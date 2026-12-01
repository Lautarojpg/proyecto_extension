/* global soundManager, musicManager */

let cartas = [];
const mazos = {
    tutorial: [],
    puesto_casa: [],
    local_centro: [],
    local_grande: [],
    eventos_aleatorios: [],
    sistema: []
};
let cartaActual = null;
let siguienteCartaHistoria = null;
let empleadosContratados = [];
let faseEscenarioActual = "tutorial";

// Puntuación inicial
let economia = {
    dinero: 50,
    reputacion: 50,
    insumos: 50
};

// Cargar cartas desde el JSON
async function cargarJuego() {
    const res = await fetch('./data/cards.json');
    cartas = await res.json();
    organizarMazos();
    mostrarCarta(mazos.tutorial[0].id);
}

function organizarMazos() {
    Object.values(mazos).forEach(mazo => mazo.length = 0);

    cartas.forEach(carta => {
        if (carta.fase === 'aleatorio' || carta.id.includes('rand')) {
            mazos.eventos_aleatorios.push(carta);
        } else if (mazos[carta.fase]) {
            mazos[carta.fase].push(carta);
        } else {
            mazos.sistema.push(carta);
        }
    });
}

function buscarCarta(id) {
    return Object.values(mazos).flat().find(carta => carta.id === id);
}

function volverAlInicio() {
    siguienteCartaHistoria = null;
    empleadosContratados = [];
    // 1. Resetear las estadísticas a los valores iniciales
    economia = { dinero: 50, reputacion: 50, insumos: 50 };
    document.getElementById('stat-dinero').innerText = economia.dinero;
    document.getElementById('stat-reputacion').innerText = economia.reputacion;
    document.getElementById('stat-insumos').innerText = economia.insumos;

    // 2. Ocultar todos los objetos
    document.querySelectorAll('.objeto').forEach(obj => {
        obj.classList.add('oculto');
    });

    // --- LIMPIAR ESTILOS DE DERROTA Y RESTABLECER MÚSICA ---
    document.getElementById('card').classList.remove("carta-derrota");
    document.getElementById('bg-layer').classList.remove("fondo-derrota");
    if (typeof musicManager !== 'undefined') {
        musicManager.setMood('menu');
    }

    // 3. Preparar la primera carta
    mostrarCarta(mazos.tutorial[0].id);

    // 4. Cambiar las pantallas
    document.getElementById("stats-bar").style.display = "none";
    document.getElementById("game-container").style.display = "none";
    document.getElementById("scene-main-menu").style.display = "flex"; 
}

function actualizarMusicaSegunEstado() {
    if (typeof musicManager === 'undefined') return;
    
    // Calcular el promedio de salud económica actual
    const saludPromedio = (economia.dinero + economia.reputacion + economia.insumos) / 3;

    if (saludPromedio >= 60) {
        musicManager.setMood('good'); // Modo Próspero / Mayor alegre
    } else if (saludPromedio >= 35) {
        musicManager.setMood('neutral'); // Modo Neutral / Aventura
    } else {
        musicManager.setMood('bad'); // Modo Crítico / Tensión menor
    }
}

function actualizarEscenario(carta) {
    let faseEscenario = carta.fase;

    // Un evento aleatorio debe conservar el escenario de la historia que dejó en pausa.
    if (carta.fase === "aleatorio") {
        const cartaEnEspera = siguienteCartaHistoria ? buscarCarta(siguienteCartaHistoria) : null;
        faseEscenario = cartaEnEspera ? cartaEnEspera.fase : faseEscenarioActual;
    } else if (carta.fase === "aleatorio_local_grande" || carta.id === "carta_fin_local_grande") {
        faseEscenario = "local_grande";
    } else if (carta.fase === "fin") {
        faseEscenario = faseEscenarioActual;
    }

    if (["tutorial", "puesto_casa", "local_centro", "local_grande"].includes(faseEscenario)) {
        faseEscenarioActual = faseEscenario;
    }

    const esLocalCentro = faseEscenario === "local_centro";
    const esLocalGrande = faseEscenario === "local_grande";

    document.getElementById('bg-base').classList.toggle('oculto', esLocalCentro || esLocalGrande);
    document.getElementById('puesto_city').classList.toggle('oculto', !esLocalCentro);
    document.getElementById('bg-large').classList.toggle('oculto', !esLocalGrande);
    document.getElementById('bg-base-mobile').classList.toggle('oculto', esLocalCentro || esLocalGrande);
    document.getElementById('bg-city-mobile').classList.toggle('oculto', !esLocalCentro);
    document.getElementById('bg-large-mobile').classList.toggle('oculto', !esLocalGrande);
}

function mostrarCarta(id) {

    if (id === "reiniciar") {
        volverAlInicio();
        return;
    }

    cartaActual = buscarCarta(id) || mazos.tutorial[0];

    // Tutorial y puesto_casa comparten el puesto frente a casa. El centro usa otro fondo.
    actualizarEscenario(cartaActual);

    document.getElementById('card-title').innerText = cartaActual.titulo;
    document.getElementById('card-description').innerText = cartaActual.descripcion;
    document.getElementById('card-image').innerText = cartaActual.imagen;

    // Resetear posición de la carta
    cardElem.style.transform = `translate(0px, 0px) rotate(0deg)`;
    overlayElem.className = 'choice-overlay';
    overlayElem.innerText = '';

    // --- LÓGICA VISUAL Y AUDITIVA DE DERROTA ---
    if (cartaActual.id.includes("game_over")) {
        cardElem.classList.add("carta-derrota");
        document.getElementById('bg-layer').classList.add("fondo-derrota");
        if (typeof musicManager !== 'undefined') {
            musicManager.setMood('gameover');
        }
    } else {
        cardElem.classList.remove("carta-derrota");
        document.getElementById('bg-layer').classList.remove("fondo-derrota");
    }
}

function actualizarEconomia(impacto) {
    economia.dinero = Math.max(0, economia.dinero + impacto.dinero);
    economia.reputacion = Math.max(0, economia.reputacion + impacto.reputacion);
    economia.insumos = Math.max(0, economia.insumos + impacto.insumos);

    document.getElementById('stat-dinero').innerText = economia.dinero;
    document.getElementById('stat-reputacion').innerText = economia.reputacion;
    document.getElementById('stat-insumos').innerText = economia.insumos;

    const netImpact = (impacto.dinero || 0) + (impacto.reputacion || 0) + (impacto.insumos || 0);
    if (netImpact > 0) {
        soundManager.playStatGain();
        if (typeof musicManager !== 'undefined') musicManager.playGoodStinger();
    } else if (netImpact < 0) {
        soundManager.playStatLoss();
        if (typeof musicManager !== 'undefined') musicManager.playBadStinger();
    }

    actualizarMusicaSegunEstado();
}

// --- LÓGICA DE SWIPE (Touch / Mouse) ---
const cardElem = document.getElementById('card');
const overlayElem = document.getElementById('choice-overlay');

let startX = 0, currentX = 0, isDragging = false;
let gestureStartedDuringCooldown = false;
let decisionLocked = false;

// Umbral para que aparezca la vista previa (texto/color) mientras arrastrás
const PREVIEW_THRESHOLD = 80;
// Umbral para que se confirme la decisión al soltar (a más alto, más recorrido hace falta)
const DECISION_THRESHOLD = 160;
const DECISION_COOLDOWN_MS = 300;

function onStart(e) {
    gestureStartedDuringCooldown = decisionLocked;
    isDragging = true;
    startX = e.touches ? e.touches[0].clientX : e.clientX;
}

function onMove(e) {
    if (!isDragging) return;
    currentX = (e.touches ? e.touches[0].clientX : e.clientX) - startX;

    // Rotación y movimiento
    let rotate = currentX * 0.05;
    cardElem.style.transform = `translate(${currentX}px, 0px) rotate(${rotate}deg)`;

    // Texto emergente según dirección
    if (currentX < -PREVIEW_THRESHOLD) {
        overlayElem.innerText = cartaActual.opcion_izquierda.texto;
        overlayElem.className = 'choice-overlay choice-left';
    } else if (currentX > PREVIEW_THRESHOLD) {
        overlayElem.innerText = cartaActual.opcion_derecha.texto;
        overlayElem.className = 'choice-overlay choice-right';
    } else {
        overlayElem.className = 'choice-overlay';
        overlayElem.innerText = '';
    }
}

function verificarDerrota() {
    if (economia.dinero <= 0) return "game_over_dinero";
    if (economia.reputacion <= 0) return "game_over_reputacion";
    return null; // Si devuelve null, significa que no perdió todavía
}

function onEnd() {
    if (!isDragging) return;
    isDragging = false;

    // Durante el cooldown se puede previsualizar la opción, pero no confirmarla.
    if (decisionLocked || gestureStartedDuringCooldown) {
        cardElem.style.transform = `translate(0px, 0px) rotate(0deg)`;
        overlayElem.className = 'choice-overlay';
        overlayElem.innerText = '';
        currentX = 0;
        gestureStartedDuringCooldown = false;
        return;
    }

    if (currentX < -DECISION_THRESHOLD) {
        // Decisión IZQUIERDA
        iniciarCooldownDecision();
        if (typeof soundManager !== 'undefined') soundManager.playSwipeLeft();
        ejecutarDecision(cartaActual.opcion_izquierda);
    } else if (currentX > DECISION_THRESHOLD) {
        // Decisión DERECHA
        iniciarCooldownDecision();
        if (typeof soundManager !== 'undefined') soundManager.playSwipeRight();
        ejecutarDecision(cartaActual.opcion_derecha);
    } else {
        // No hizo el swipe lo suficientemente largo, la carta vuelve al centro
        cardElem.style.transform = `translate(0px, 0px) rotate(0deg)`;
        overlayElem.className = 'choice-overlay';
    }
    currentX = 0;
    gestureStartedDuringCooldown = false;
}

function iniciarCooldownDecision() {
    decisionLocked = true;
    cardElem.classList.add('decision-cooldown');

    window.setTimeout(() => {
        decisionLocked = false;
        cardElem.classList.remove('decision-cooldown');
    }, DECISION_COOLDOWN_MS);
}

function esPantallaMovil() {
    return window.matchMedia('(max-width: 768px)').matches;
}

function mostrarImpacto(impacto) {
    const feedback = document.getElementById('impact-feedback');
    const estadisticas = [
        { clave: 'dinero', icono: '💰' },
        { clave: 'reputacion', icono: '⭐' },
        { clave: 'insumos', icono: '📦' }
    ];

    feedback.replaceChildren();
    estadisticas
        .filter(({ clave }) => impacto[clave] !== 0)
        .forEach(({ clave, icono }) => {
            const cambio = impacto[clave];
            const item = document.createElement('span');
            item.className = `impact-item ${cambio > 0 ? 'impact-positive' : 'impact-negative'}`;
            item.textContent = `${icono} ${cambio > 0 ? '+' : ''}${cambio}`;
            feedback.appendChild(item);
        });

    if (!feedback.children.length) return;
    feedback.classList.remove('impact-visible');
    void feedback.offsetWidth;
    feedback.classList.add('impact-visible');
    window.setTimeout(() => feedback.classList.remove('impact-visible'), 900);
}

function mostrarSiguienteCarta(id, impacto) {
    mostrarImpacto(impacto);

    if (!esPantallaMovil()) {
        mostrarCarta(id);
        return;
    }

    cardElem.classList.add('mobile-card-break');
    cardElem.style.transform = `translate(0px, 0px) rotate(0deg)`;

    window.setTimeout(() => {
        mostrarCarta(id);
        cardElem.classList.remove('mobile-card-break');
    }, 500);
}

function ejecutarDecision(opcion) {
    // 1. Si es reiniciar (Game Over o Victoria), vuelve al menú y corta acá
    if (opcion.siguiente_id === "reiniciar") {
        volverAlInicio();
        return; 
    }

    // 2. Aplicamos impactos, sumando siempre +10 de insumos por turno
    let impactoFinal = { dinero: 0, reputacion: 0, insumos: 10 }; 
    if (opcion.impacto) {
        impactoFinal.dinero = opcion.impacto.dinero || 0;
        impactoFinal.reputacion = opcion.impacto.reputacion || 0;
        impactoFinal.insumos = (opcion.impacto.insumos || 0) + 10; 
    }
    actualizarEconomia(impactoFinal);

    if (opcion.objeto) {
        agregarObjeto(opcion.objeto);
    }

    // 3. Revisamos si perdió
    const idDerrota = verificarDerrota();
    if (idDerrota) {
        mostrarSiguienteCarta(idDerrota, impactoFinal);
        return;
    }

    // 4. Revisar avance de etapa según dinero
    const esFaseCasa = cartaActual.fase === "puesto_casa";
    if (esFaseCasa && economia.dinero >= 150 && !cartaActual.id.includes("rand") && !cartaActual.id.includes("tut")) {
        mostrarSiguienteCarta("carta_024", impactoFinal);
        return;
    }

    // 5. Sistema de Cartas Aleatorias e Intercalado
    const esCartaActualAleatoria = cartaActual.fase.startsWith("aleatorio");
    const esTutorial = cartaActual.id.includes("tut");

    // Resolver IDs especiales de empleados
    let idDestino = opcion.siguiente_id;
    if (idDestino === "iniciar_conflictos") {
        idDestino = obtenerPrimerConflictosEmpleado();
    } else if (idDestino === "siguiente_empleado") {
        idDestino = obtenerSegundoConflictosEmpleado();
    }

    if (esCartaActualAleatoria) {
        // Si veníamos de una carta aleatoria
        if (siguienteCartaHistoria) {
            // Reanudar la carta de la historia principal que estaba en espera
            const proximaId = siguienteCartaHistoria;
            siguienteCartaHistoria = null;
            mostrarSiguienteCarta(proximaId, impactoFinal);
        } else if (idDestino === "evento_aleatorio") {
            // Si no hay carta de historia en cola (ej. fase final), mostrar otro evento aleatorio
            mostrarSiguienteCarta(obtenerCartaAleatoria().id, impactoFinal);
        } else {
            mostrarSiguienteCarta(idDestino, impactoFinal);
        }
    } else {
        // Carta de la historia principal o tutorial
        if (idDestino === "evento_aleatorio") {
            mostrarSiguienteCarta(obtenerCartaAleatoria().id, impactoFinal);
        } else {
            // Probabilidad del 10% de activar un evento aleatorio antes de seguir la historia principal
            const PROBABILIDAD_EVENTO_RANDOM = 0.10;
            const esEmpleadoConflict = cartaActual.id.includes("mat") || cartaActual.id.includes("nic") || cartaActual.id.includes("mar") || cartaActual.id.includes("mia");
            const esFlujoEmpleados = ["carta_032", "carta_033", "carta_034", "carta_035", "carta_036", "carta_037", "carta_038", "carta_039", "carta_040", "carta_041", "carta_042", "carta_043"].includes(cartaActual.id);
            if (!esTutorial && !esEmpleadoConflict && !esFlujoEmpleados && Math.random() < PROBABILIDAD_EVENTO_RANDOM) {
                siguienteCartaHistoria = idDestino;
                mostrarSiguienteCarta(obtenerCartaAleatoria().id, impactoFinal);
            } else {
                mostrarSiguienteCarta(idDestino, impactoFinal);
            }
        }
    }
}

function obtenerPrimerConflictosEmpleado() {
    const primerEmp = empleadosContratados[0];
    if (primerEmp === "mateo") return "carta_mat_001";
    if (primerEmp === "martin") return "carta_mar_001";
    return "carta_proximamente";
}

function obtenerSegundoConflictosEmpleado() {
    const segundoEmp = empleadosContratados[1];
    if (segundoEmp === "nico") return "carta_nic_001";
    if (segundoEmp === "mia") return "carta_mia_001";
    return "carta_proximamente";
}

function obtenerCartaAleatoria() {
    const faseEvento = cartaActual.fase.startsWith("aleatorio")
        ? cartaActual.fase
        : cartaActual.fase === "local_grande" ? "aleatorio_local_grande" : "aleatorio";
    let eventos = mazos.eventos_aleatorios.filter(c => c.fase === faseEvento && c.id !== cartaActual.id);
    if (eventos.length === 0) {
        eventos = mazos.eventos_aleatorios.filter(c => c.fase === faseEvento);
    }
    return eventos[Math.floor(Math.random() * eventos.length)];
}

function agregarObjeto(nombre){
    if (["mateo", "martin", "nico", "mia"].includes(nombre)) {
        if (!empleadosContratados.includes(nombre)) {
            empleadosContratados.push(nombre);
        }
    }
    const elem = document.getElementById(nombre);
    if (elem) {
        elem.classList.remove("oculto");
        if (typeof soundManager !== 'undefined') soundManager.playUnlockItem();
    }
}

// Boton de iniciar el juego
document.getElementById("btn-start").onclick = () => {
    soundManager.playClick();
    if (typeof musicManager !== 'undefined') {
        musicManager.start();
        actualizarMusicaSegunEstado();
    }
    document.getElementById("scene-main-menu").style.display="none";
    document.getElementById("stats-bar").style.display="flex";
    document.getElementById("game-container").style.display="flex";
}

// Iniciar música del menú tras interacción inicial
document.addEventListener('pointerdown', () => {
    if (typeof musicManager !== 'undefined' && musicManager.isEnabled() && !musicManager.isPlaying) {
        musicManager.setMood('menu');
        musicManager.start();
    }
}, { once: true });

// Event Listeners
cardElem.addEventListener('mousedown', onStart);
document.addEventListener('mousemove', onMove);
document.addEventListener('mouseup', onEnd);

cardElem.addEventListener('touchstart', onStart);
document.addEventListener('touchmove', onMove);
document.addEventListener('touchend', onEnd);

// Iniciar juego
document.getElementById("modal-settings").style.display = "none";
cargarJuego();
