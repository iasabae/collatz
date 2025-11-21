const canvas = document.getElementById('simulationCanvas');
const ctx = canvas.getContext('2d');
const overviewContainer = document.getElementById('overview-container');
const overviewCanvas = document.getElementById('overviewCanvas');
const overviewCtx = overviewCanvas.getContext('2d');
const startBtn = document.getElementById('startBtn');
const startNumberInput = document.getElementById('startNumber');
const speedControl = document.getElementById('speedControl');
const stepCountDisplay = document.getElementById('stepCount');
const maxValueDisplay = document.getElementById('maxValue');

let sequence = [];
let animationId;
let currentStepIndex = 0;
let camera = { x: 0, y: 0, zoom: 1 };
let blockSize = 60;
let stepSpacing = 180; // Wider spacing (3x block size)
let animationSpeed = 100; // Default slower (higher value = slower)
let frameCounter = 0;
let particles = [];
let stars = [];
let popupNumber = null;
let popupScale = 0;
let popupAlpha = 0;
let lastPopupIndex = -1; // Track which index already showed popup
let isFinished = false; // Track if sequence reached 1

function drawPathOverview() {
    // Make container visible
    overviewContainer.style.display = 'block';

    // Resize overview canvas to match container
    overviewCanvas.width = overviewContainer.clientWidth - 20; // Subtract padding
    overviewCanvas.height = 300;

    const width = overviewCanvas.width;
    const height = overviewCanvas.height;

    // Clear
    overviewCtx.clearRect(0, 0, width, height);

    // Background
    overviewCtx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    overviewCtx.fillRect(0, 0, width, height);

    if (sequence.length < 2) return;

    const maxVal = Math.max(...sequence);
    const padding = 40;
    const drawWidth = width - padding * 2;
    const drawHeight = height - padding * 2;

    const stepX = drawWidth / (sequence.length - 1);
    // Use log scale for Y if max value is very large, otherwise linear
    const useLogScale = maxVal > 1000;
    const scaleY = drawHeight / (useLogScale ? Math.log10(maxVal) : maxVal);

    // Draw Path Line
    overviewCtx.beginPath();
    overviewCtx.strokeStyle = '#00FF00';
    overviewCtx.lineWidth = 2;

    for (let i = 0; i < sequence.length; i++) {
        const val = sequence[i];
        const px = padding + i * stepX;
        const plotVal = useLogScale ? Math.log10(val) : val;
        const py = height - padding - (plotVal * scaleY);

        if (i === 0) overviewCtx.moveTo(px, py);
        else overviewCtx.lineTo(px, py);
    }
    overviewCtx.stroke();

    // Draw Points
    for (let i = 0; i < sequence.length; i++) {
        const val = sequence[i];
        const px = padding + i * stepX;
        const plotVal = useLogScale ? Math.log10(val) : val;
        const py = height - padding - (plotVal * scaleY);

        overviewCtx.fillStyle = val === 1 ? '#FFD700' : (val % 2 === 0 ? '#00BFFF' : '#FF4500');
        overviewCtx.beginPath();
        overviewCtx.arc(px, py, 3, 0, Math.PI * 2);
        overviewCtx.fill();
    }

    // Stats Text
    overviewCtx.fillStyle = 'white';
    overviewCtx.font = 'bold 16px "Press Start 2P", monospace';
    overviewCtx.textAlign = 'left';
    overviewCtx.fillText(`PATH COMPLETED!`, padding, 40);
    overviewCtx.font = '12px "Press Start 2P", monospace';
    overviewCtx.fillText(`Total Steps: ${sequence.length - 1}`, padding, 70);
    overviewCtx.fillText(`Max Value: ${maxVal}`, padding, 90);
    overviewCtx.fillText(useLogScale ? '(Log Scale)' : '(Linear Scale)', width - padding - 150, 40);
}

// Resize canvas to fit container
function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
    initStars();
    initBackgroundObjects();
    draw();
}

window.addEventListener('resize', resizeCanvas);

// Speed calculation function - ONLY CHANGE THIS ONE PLACE
function calculateSpeed(sliderValue) {
    // Adjust MAX_SPEED to control the slowest speed
    const MAX_SPEED = 50; // Higher = slower maximum speed
    // Map slider: 1 -> MAX_SPEED (slowest), 100 -> 1 (fastest)
    return (MAX_SPEED + 1) - (parseInt(sliderValue) * (MAX_SPEED / 100));
}

// Speed Control Listener
speedControl.addEventListener('input', (e) => {
    animationSpeed = calculateSpeed(e.target.value);
});

// Settings Variables
let collatzMultiplier = 3;
let collatzAdder = 1;
let collatzDivisor = 2;

// Settings DOM Elements
const settingsBtn = document.getElementById('settingsBtn');
const stopBtn = document.getElementById('stopBtn');
const settingsModal = document.getElementById('settingsModal');
const closeSettingsBtn = document.getElementById('closeSettingsBtn');
const ruleMultiplierInput = document.getElementById('ruleMultiplier');
const ruleAdderInput = document.getElementById('ruleAdder');
const ruleDivisorInput = document.getElementById('ruleDivisor');

// Stop Button Listener
stopBtn.addEventListener('click', () => {
    if (sequence.length > 0 && !isFinished) {
        cancelAnimationFrame(animationId);
        isFinished = true;

        // Slice sequence to keep only up to current step
        sequence = sequence.slice(0, currentStepIndex + 1);

        // Show overview
        drawPathOverview();
    }
});

// Settings Event Listeners
settingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'flex';
});

closeSettingsBtn.addEventListener('click', () => {
    settingsModal.style.display = 'none';
    // Update rules
    collatzMultiplier = parseInt(ruleMultiplierInput.value) || 3;
    collatzAdder = parseInt(ruleAdderInput.value) || 1;
    collatzDivisor = parseInt(ruleDivisorInput.value) || 2;
});

// Collatz Algorithm with Configurable Rules
function generateCollatzSequence(n) {
    const seq = [n];
    let steps = 0;
    const MAX_STEPS = 1000; // Prevent infinite loops with custom rules

    while (n !== 1 && steps < MAX_STEPS) {
        if (n % collatzDivisor === 0) {
            n = Math.floor(n / collatzDivisor);
        } else {
            n = collatzMultiplier * n + collatzAdder;
        }
        seq.push(n);
        steps++;
    }
    return seq;
}

// Particle System
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 2;
        this.vy = (Math.random() - 0.5) * 2;
        this.life = 1.0;
        this.color = color;
        this.size = Math.random() * 5 + 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= 0.02;
        this.size *= 0.95;
    }

    draw(ctx, cam) {
        const screenX = (this.x + cam.x) * cam.zoom + canvas.width / 2;
        const screenY = canvas.height - ((this.y + cam.y) * cam.zoom + canvas.height / 2);

        if (this.life > 0) {
            ctx.fillStyle = this.color;
            ctx.globalAlpha = this.life;
            ctx.beginPath();
            ctx.arc(screenX, screenY, this.size * cam.zoom, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }
    }
}

function initStars() {
    stars = [];
    for (let i = 0; i < 200; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            size: Math.random() * 2,
            alpha: Math.random()
        });
    }
}

// Background objects
let backgroundObjects = {
    birds: [],
    clouds: [],
    planes: [],
    rockets: [],
    satellites: [],
    moon: { x: 0, y: 0, phase: 0 },
    planets: []
};

function initBackgroundObjects() {
    // Birds (low altitude: 0-300)
    backgroundObjects.birds = [];
    for (let i = 0; i < 5; i++) {
        backgroundObjects.birds.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 200,
            speed: Math.random() * 0.5 + 0.3,
            wingFlap: Math.random() * Math.PI * 2
        });
    }

    // Clouds (low-mid altitude: 100-500)
    backgroundObjects.clouds = [];
    for (let i = 0; i < 8; i++) {
        backgroundObjects.clouds.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 300 + 100,
            size: Math.random() * 40 + 30,
            speed: Math.random() * 0.2 + 0.1
        });
    }

    // Planes (mid altitude: 400-800)
    backgroundObjects.planes = [];
    for (let i = 0; i < 3; i++) {
        backgroundObjects.planes.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 400 + 400,
            speed: Math.random() * 2 + 1
        });
    }

    // Rockets (high altitude: 800-2000)
    backgroundObjects.rockets = [];
    for (let i = 0; i < 2; i++) {
        backgroundObjects.rockets.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 1200 + 800,
            speed: Math.random() * 3 + 2,
            flame: 0
        });
    }

    // Satellites (space: 2000+)
    backgroundObjects.satellites = [];
    for (let i = 0; i < 3; i++) {
        backgroundObjects.satellites.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 500 + 2000,
            speed: Math.random() * 1 + 0.5,
            rotation: Math.random() * Math.PI * 2
        });
    }

    // Moon
    backgroundObjects.moon = {
        x: Math.random() * canvas.width,
        y: 3000 + Math.random() * 500
    };

    // Planets (deep space: 3000+)
    backgroundObjects.planets = [];
    const planetColors = ['#FF6347', '#4169E1', '#32CD32', '#FFD700', '#9370DB'];
    for (let i = 0; i < 4; i++) {
        backgroundObjects.planets.push({
            x: Math.random() * canvas.width,
            y: Math.random() * 2000 + 3000,
            size: Math.random() * 50 + 20,
            color: planetColors[Math.floor(Math.random() * planetColors.length)],
            speed: Math.random() * 0.2 + 0.05
        });
    }
}

function drawBackground(height) {
    // Sky gradient
    let gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);

    if (height < 500) {
        // Day sky
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(1, '#E0F7FA');
    } else if (height < 1500) {
        // Stratosphere / Transition
        gradient.addColorStop(0, '#4169E1');
        gradient.addColorStop(1, '#87CEEB');
    } else if (height < 3000) {
        // Space transition
        gradient.addColorStop(0, '#191970');
        gradient.addColorStop(1, '#4169E1');
    } else {
        // Deep space
        gradient.addColorStop(0, '#000000');
        gradient.addColorStop(1, '#191970');
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Birds (0-300)
    if (height < 300) {
        ctx.fillStyle = 'black';
        backgroundObjects.birds.forEach(bird => {
            bird.x += bird.speed;
            if (bird.x > canvas.width + 20) bird.x = -20;
            bird.wingFlap += 0.2;

            const wingY = Math.sin(bird.wingFlap) * 5;
            ctx.beginPath();
            ctx.moveTo(bird.x, bird.y);
            ctx.lineTo(bird.x - 10, bird.y - 5 + wingY);
            ctx.lineTo(bird.x + 10, bird.y - 5 + wingY);
            ctx.fill();
        });
    }

    // Clouds (100-500)
    if (height > 50 && height < 800) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        backgroundObjects.clouds.forEach(cloud => {
            cloud.x += cloud.speed;
            if (cloud.x > canvas.width + cloud.size) cloud.x = -cloud.size;

            ctx.beginPath();
            ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.size * 0.5, cloud.y - cloud.size * 0.5, cloud.size * 0.8, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.size, cloud.y, cloud.size * 0.6, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    // Planes (400-800)
    if (height > 300 && height < 1000) {
        ctx.fillStyle = '#C0C0C0';
        backgroundObjects.planes.forEach(plane => {
            plane.x += plane.speed;
            if (plane.x > canvas.width + 40) plane.x = -40;

            ctx.beginPath();
            ctx.moveTo(plane.x, plane.y);
            ctx.lineTo(plane.x - 30, plane.y - 5);
            ctx.lineTo(plane.x - 30, plane.y + 5);
            ctx.lineTo(plane.x + 10, plane.y);
            ctx.fill();

            // Wings
            ctx.fillStyle = '#A9A9A9';
            ctx.beginPath();
            ctx.moveTo(plane.x - 15, plane.y);
            ctx.lineTo(plane.x - 25, plane.y - 15);
            ctx.lineTo(plane.x - 5, plane.y);
            ctx.fill();
        });
    }

    // Rockets (800-2000)
    if (height > 600 && height < 2500) {
        backgroundObjects.rockets.forEach(rocket => {
            rocket.y -= rocket.speed * 0.5; // Move up relative to world, but we just animate position
            if (rocket.y < -100) rocket.y = canvas.height + 100;
            rocket.x += (Math.random() - 0.5) * 2; // Jitter

            // Body
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(rocket.x - 10, rocket.y, 20, 60);

            // Nose
            ctx.fillStyle = '#FF0000';
            ctx.beginPath();
            ctx.moveTo(rocket.x - 10, rocket.y);
            ctx.lineTo(rocket.x + 10, rocket.y);
            ctx.lineTo(rocket.x, rocket.y - 20);
            ctx.fill();

            // Flame
            ctx.fillStyle = '#FFA500';
            ctx.beginPath();
            ctx.moveTo(rocket.x - 8, rocket.y + 60);
            ctx.lineTo(rocket.x + 8, rocket.y + 60);
            ctx.lineTo(rocket.x, rocket.y + 90 + Math.random() * 20);
            ctx.fill();
        });
    }

    // Stars (200+)
    if (height > 200) {
        const starAlpha = Math.min((height - 200) / 1000, 1);
        ctx.fillStyle = 'white';
        stars.forEach(star => {
            ctx.globalAlpha = star.alpha * starAlpha;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    }

    // Moon (2000+)
    if (height >= 2000 && height < 4000) {
        const moonAlpha = Math.min((height - 2000) / 500, 1);
        ctx.globalAlpha = moonAlpha;
        ctx.fillStyle = '#F0F0F0';
        ctx.beginPath();
        ctx.arc(backgroundObjects.moon.x, backgroundObjects.moon.y, 40, 0, Math.PI * 2);
        ctx.fill();

        // Moon craters
        ctx.fillStyle = '#D0D0D0';
        ctx.beginPath();
        ctx.arc(backgroundObjects.moon.x - 10, backgroundObjects.moon.y - 8, 8, 0, Math.PI * 2);
        ctx.arc(backgroundObjects.moon.x + 12, backgroundObjects.moon.y + 5, 6, 0, Math.PI * 2);
        ctx.arc(backgroundObjects.moon.x - 5, backgroundObjects.moon.y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }

    // Satellites (2000+)
    if (height >= 2000) {
        backgroundObjects.satellites.forEach(sat => {
            sat.x += sat.speed;
            if (sat.x > canvas.width + 50) sat.x = -50;
            sat.rotation += 0.02;

            const satAlpha = Math.min((height - 2000) / 500, 1);
            ctx.globalAlpha = satAlpha;
            ctx.save();
            ctx.translate(sat.x, sat.y);
            ctx.rotate(sat.rotation);

            // Satellite body
            ctx.fillStyle = '#AAAAAA';
            ctx.fillRect(-8, -8, 16, 16);

            // Solar panels
            ctx.fillStyle = '#4169E1';
            ctx.fillRect(-20, -6, 10, 12);
            ctx.fillRect(10, -6, 10, 12);

            ctx.restore();
            ctx.globalAlpha = 1.0;
        });
    }

    // Planets (3000+)
    if (height >= 3000) {
        backgroundObjects.planets.forEach(planet => {
            planet.x += planet.speed;
            if (planet.x > canvas.width + planet.size) planet.x = -planet.size;

            const planetAlpha = Math.min((height - 3000) / 1000, 1);
            ctx.globalAlpha = planetAlpha * 0.8;
            ctx.fillStyle = planet.color;
            ctx.beginPath();
            ctx.arc(planet.x, planet.y, planet.size, 0, Math.PI * 2);
            ctx.fill();

            // Planet ring (for some planets)
            if (Math.random() > 0.5) {
                ctx.strokeStyle = planet.color;
                ctx.globalAlpha = planetAlpha * 0.4;
                ctx.lineWidth = planet.size * 0.2;
                ctx.beginPath();
                ctx.ellipse(planet.x, planet.y, planet.size * 1.5, planet.size * 0.3, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.globalAlpha = 1.0;
        });
    }

    // Ground (0-100)
    if (height < 100) {
        const groundY = canvas.height - ((0 + camera.y) * camera.zoom + canvas.height / 2);
        ctx.fillStyle = '#5b8c36';
        ctx.fillRect(0, groundY, canvas.width, canvas.height - groundY);
    }
}

function drawBlock(x, y, size, type = 'grass', value) {
    // Use stepSpacing for X coordinate
    const screenX = (x * stepSpacing + camera.x) * camera.zoom + canvas.width / 2;
    const screenY = canvas.height - ((y * size + camera.y) * camera.zoom + canvas.height / 2);

    const s = size * camera.zoom;

    if (screenX < -s || screenX > canvas.width || screenY < -s || screenY > canvas.height) return;

    ctx.fillStyle = type === 'grass' ? '#5b8c36' : (type === 'stone' ? '#7d7d7d' : '#ffd700');
    ctx.fillRect(screenX, screenY, s, s);

    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(screenX, screenY, s, s);

    if (s > 20) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.font = `bold ${Math.max(12, s * 0.4)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeText(value, screenX + s / 2, screenY + s / 2);
        ctx.fillText(value, screenX + s / 2, screenY + s / 2);
    }
}

function updateStats() {
    if (currentStepIndex < sequence.length) {
        stepCountDisplay.textContent = currentStepIndex;
        maxValueDisplay.textContent = Math.max(...sequence.slice(0, currentStepIndex + 1));
    }
}

function updateCamera() {
    if (sequence.length === 0) return;

    // Target the CURRENT block using stepSpacing
    const targetX = -currentStepIndex * stepSpacing;
    const targetY = -sequence[currentStepIndex] * blockSize;

    // Adjust camera speed based on animation speed
    // animationSpeed: 1 (fastest) ~ 50 (slowest)
    // We want higher lerp factor for faster animation so it doesn't lag behind
    // Base 0.05 (slow), up to ~0.25 (fast)
    const lerpFactor = 0.05 + Math.max(0, (50 - animationSpeed) * 0.004);

    camera.x += (targetX - camera.x) * lerpFactor;
    camera.y += (targetY - camera.y) * lerpFactor;

    camera.zoom = 0.6;
}

function draw() {
    const currentHeight = sequence[currentStepIndex] * blockSize;
    drawBackground(currentHeight / blockSize);

    if (currentStepIndex > 0) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 5 * camera.zoom;

        for (let i = 0; i < currentStepIndex; i++) {
            // Use stepSpacing for X
            const x1 = (i * stepSpacing + camera.x) * camera.zoom + canvas.width / 2 + blockSize * camera.zoom / 2;
            const y1 = canvas.height - ((sequence[i] * blockSize + camera.y) * camera.zoom + canvas.height / 2) + blockSize * camera.zoom / 2;
            const x2 = ((i + 1) * stepSpacing + camera.x) * camera.zoom + canvas.width / 2 + blockSize * camera.zoom / 2;
            const y2 = canvas.height - ((sequence[i + 1] * blockSize + camera.y) * camera.zoom + canvas.height / 2) + blockSize * camera.zoom / 2;

            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
        }
        ctx.stroke();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        particles[i].draw(ctx, camera);
        if (particles[i].life <= 0) particles.splice(i, 1);
    }

    for (let i = 0; i <= currentStepIndex && i < sequence.length; i++) {
        const val = sequence[i];
        let blockType = 'stone';
        if (val === 1) blockType = 'gold';
        else if (val % 2 !== 0) blockType = 'grass';

        drawBlock(i, val, blockSize, blockType, val);
    }

    // Draw popup number effect
    if (popupNumber !== null && popupAlpha > 0) {
        const fontSize = 120 * popupScale;
        ctx.save();
        ctx.globalAlpha = popupAlpha;
        ctx.font = `bold ${fontSize}px 'Press Start 2P', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Glow effect
        ctx.shadowColor = popupNumber === 1 ? '#FFD700' : (popupNumber % 2 === 0 ? '#00BFFF' : '#00FF00');
        ctx.shadowBlur = 30 * popupScale;

        // Outline
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 8 * popupScale;
        ctx.strokeText(popupNumber, canvas.width / 2, canvas.height / 2);

        // Fill
        ctx.fillStyle = popupNumber === 1 ? '#FFD700' : (popupNumber % 2 === 0 ? '#FFFFFF' : '#00FF00');
        ctx.fillText(popupNumber, canvas.width / 2, canvas.height / 2);

        ctx.restore();
    }
}

function animate() {
    // Calculate distance to current target
    const targetX = -currentStepIndex * stepSpacing;
    const targetY = -sequence[currentStepIndex] * blockSize;
    const dist = Math.sqrt(Math.pow(targetX - camera.x, 2) + Math.pow(targetY - camera.y, 2));

    // Check if camera has arrived at current block (and popup hasn't been shown yet)
    // Increased threshold to catch fast speeds
    if (dist < blockSize * 5 && lastPopupIndex !== currentStepIndex) {
        // Trigger popup when camera arrives at this block
        popupNumber = sequence[currentStepIndex];
        popupScale = 0;
        popupAlpha = 1;
        lastPopupIndex = currentStepIndex;
    }

    // Only advance if camera is close enough
    if (dist < blockSize * 10) {
        frameCounter++;
    }

    if (frameCounter >= animationSpeed) {
        if (currentStepIndex < sequence.length - 1) {
            const currentVal = sequence[currentStepIndex];
            const nextVal = sequence[currentStepIndex + 1];
            const isGoingUp = nextVal > currentVal;

            const oldX = currentStepIndex * stepSpacing;
            const oldY = sequence[currentStepIndex] * blockSize;
            const newX = (currentStepIndex + 1) * stepSpacing;
            const newY = sequence[currentStepIndex + 1] * blockSize;

            const numPathParticles = 15;
            for (let j = 0; j < numPathParticles; j++) {
                const t = j / numPathParticles;
                const pathX = oldX + (newX - oldX) * t;
                const pathY = oldY + (newY - oldY) * t;

                if (isGoingUp) {
                    for (let k = 0; k < 3; k++) {
                        const colors = ['#FF4500', '#FF6347', '#FFD700', '#FF8C00'];
                        const color = colors[Math.floor(Math.random() * colors.length)];
                        const particle = new Particle(pathX + blockSize / 2, pathY + blockSize / 2, color);
                        particle.vy = Math.random() * 3 + 1;
                        particle.vx = (Math.random() - 0.5) * 2;
                        particle.size = Math.random() * 8 + 4;
                        particles.push(particle);
                    }
                } else {
                    for (let k = 0; k < 2; k++) {
                        const grays = ['#FFFFFF', '#E0E0E0', '#C0C0C0', '#D3D3D3'];
                        const color = grays[Math.floor(Math.random() * grays.length)];
                        const particle = new Particle(pathX + blockSize / 2, pathY + blockSize / 2, color);
                        particle.vy = -(Math.random() * 2 + 0.5);
                        particle.vx = (Math.random() - 0.5) * 3;
                        particle.size = Math.random() * 10 + 5;
                        particle.life = 1.5;
                        particles.push(particle);
                    }
                }
            }

            currentStepIndex++;
            updateStats();

            // Fallback: If popup wasn't shown yet (fast speed), show it now
            if (lastPopupIndex !== currentStepIndex) {
                popupNumber = sequence[currentStepIndex];
                popupScale = 0;
                popupAlpha = 1;
                lastPopupIndex = currentStepIndex;
            }
        } else {
            // Reached the end (1)
            if (!isFinished && sequence[currentStepIndex] === 1) {
                isFinished = true;
                drawPathOverview();
            }
        }
        frameCounter = 0;
    }

    // Animate popup effect
    if (popupNumber !== null) {
        if (popupScale < 1) {
            popupScale += 0.15;
        } else {
            popupScale += 0.05;
        }

        if (popupScale > 0.8) {
            popupAlpha -= 0.04;
        }

        if (popupAlpha <= 0) {
            popupNumber = null;
            popupScale = 0;
            popupAlpha = 0;
        }
    }

    updateCamera();
    draw();

    if (currentStepIndex < sequence.length || particles.length > 0 || Math.abs(targetX - camera.x) > 1 || Math.abs(targetY - camera.y) > 1) {
        animationId = requestAnimationFrame(animate);
    }
}

startBtn.addEventListener('click', () => {
    const startNum = parseInt(startNumberInput.value);
    if (isNaN(startNum) || startNum < 1) return;

    cancelAnimationFrame(animationId);
    sequence = generateCollatzSequence(startNum);
    currentStepIndex = 0;
    frameCounter = 0;
    particles = [];
    lastPopupIndex = -1; // Reset popup tracker
    isFinished = false; // Reset finished state

    // Hide overview container
    overviewContainer.style.display = 'none';

    // Initialize speed from slider
    animationSpeed = calculateSpeed(speedControl.value);

    // Reset Camera to start
    camera = { x: 0, y: -sequence[0] * blockSize, zoom: 0.6 };

    resizeCanvas();
    animate();
});

// Init
resizeCanvas();
