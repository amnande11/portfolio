/**
 * Holographic Procedural Creature Simulation
 * 
 * Preserves the biomechanical kinematics, alternating 2-bone IK gait,
 * and wave-propagated spine constraints of the original simulation while upgrading
 * the visual representation into a translucent holographic digital specimen.
 */

// -----------------------------------------------------------------------------
// Vector Helper Class (Preserved)
// -----------------------------------------------------------------------------
class Vec2 {
    constructor(x, y) {
        this.x = x;
        this.y = y;
    }
    add(v) { return new Vec2(this.x + v.x, this.y + v.y); }
    sub(v) { return new Vec2(this.x - v.x, this.y - v.y); }
    mult(n) { return new Vec2(this.x * n, this.y * n); }
    mag() { return Math.hypot(this.x, this.y); }
    norm() {
        const m = this.mag();
        return m === 0 ? new Vec2(0, 0) : new Vec2(this.x / m, this.y / m);
    }
    copy() { return new Vec2(this.x, this.y); }
}

// -----------------------------------------------------------------------------
// Configuration & Biomechanics Parameters (Preserved)
// -----------------------------------------------------------------------------
const NUM_SEGMENTS = 16;
const SEGMENT_LENGTH = 15.0;
const MAX_TURN_ANGLE = (25 * Math.PI) / 180;
const SPINE_BASE_RAD = 12.0;
const TAIL_WIGGLE_FREQ = 0.15;
const TAIL_WIGGLE_AMP = (30 * Math.PI) / 180;
const HEAD_STIFFNESS = 5.0;
const HEAD_DAMPING = 0.5;
const MAX_SPEED = 340.0;

const FRONT_LEG_IDX = 3;
const BACK_LEG_IDX = 9;
const UPPER_LEG_LEN = 30.0;
const LOWER_LEG_LEN = 35.0;
const STANCE_LATERAL = 45.0;
const STANCE_FORWARD = 25.0;
const STEP_THRESHOLD = 40.0;
const STEP_DURATION = 0.25;

// -----------------------------------------------------------------------------
// Mathematical Functions (Preserved)
// -----------------------------------------------------------------------------
function mod(n, m) {
    return ((n % m) + m) % m;
}

function limitAngle(angle, reference, maxDiff) {
    let diff = mod((angle - reference + Math.PI), (2 * Math.PI)) - Math.PI;
    let clampedDiff = Math.max(-maxDiff, Math.min(maxDiff, diff));
    return reference + clampedDiff;
}

function solve2BoneIK(hip, target, L1, L2, bendDir) {
    let vec = target.sub(hip);
    let dist = vec.mag();
    
    const maxReach = L1 + L2 - 0.1;
    if (dist > maxReach) {
        vec = vec.norm().mult(maxReach);
        target = hip.add(vec);
        dist = maxReach;
    } else if (dist < 0.1) {
        dist = 0.1;
    }
    
    let angleToTarget = Math.atan2(vec.y, vec.x);
    let cosVal = (L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist);
    cosVal = Math.max(-1.0, Math.min(1.0, cosVal));
    let alpha = Math.acos(cosVal);
    
    let kneeAngle = angleToTarget + (bendDir * alpha);
    let knee = hip.add(new Vec2(Math.cos(kneeAngle), Math.sin(kneeAngle)).mult(L1));
    
    return { knee, target };
}

function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

// -----------------------------------------------------------------------------
// Leg Kinematics (Preserved)
// -----------------------------------------------------------------------------
class Leg {
    constructor(side, attachIdx, isFront) {
        this.side = side; // -1 (left) or 1 (right)
        this.attachIdx = attachIdx;
        this.isFront = isFront;
        
        this.plantedPos = new Vec2(0, 0);
        this.isStepping = false;
        this.stepTimer = 0.0;
        this.stepStartPos = new Vec2(0, 0);
        this.stepTargetPos = new Vec2(0, 0);
        
        this.L1 = UPPER_LEG_LEN;
        this.L2 = LOWER_LEG_LEN;
        
        this.bendDir = isFront ? -this.side : this.side;
    }

    updateIdealStance(hipPos, bodyAngle, velocityVec) {
        let forward = new Vec2(Math.cos(bodyAngle), Math.sin(bodyAngle));
        let right = new Vec2(Math.cos(bodyAngle + Math.PI / 2), Math.sin(bodyAngle + Math.PI / 2));
        
        let forwardOffset = forward.mult(STANCE_FORWARD * (this.isFront ? 1 : -0.5));
        let lateralOffset = right.mult(STANCE_LATERAL * this.side);
        
        let offset = forwardOffset.add(lateralOffset);
        let lead = velocityVec.mult(0.25);
        
        return hipPos.add(offset).add(lead);
    }

    step(dt) {
        if (!this.isStepping) return;
        
        this.stepTimer += dt;
        let t = this.stepTimer / STEP_DURATION;
        
        if (t >= 1.0) {
            this.plantedPos = this.stepTargetPos.copy();
            this.isStepping = false;
            this.stepTimer = 0.0;
        } else {
            let easedT = easeInOutQuad(t);
            let diff = this.stepTargetPos.sub(this.stepStartPos).mult(easedT);
            this.plantedPos = this.stepStartPos.add(diff);
        }
    }
}

// -----------------------------------------------------------------------------
// Lizard Specimen (Kinematics Preserved, Visuals Upgraded to Hologram)
// -----------------------------------------------------------------------------
class Lizard {
    constructor(startPos) {
        this.positions = Array.from({ length: NUM_SEGMENTS }, () => startPos.copy());
        this.angles = Array.from({ length: NUM_SEGMENTS }, () => 0.0);
        
        this.velocity = new Vec2(0, 0);
        this.distanceTraveled = 0.0;
        
        this.legs = [
            new Leg(-1, FRONT_LEG_IDX, true),  // FL
            new Leg( 1, FRONT_LEG_IDX, true),  // FR
            new Leg(-1, BACK_LEG_IDX, false),  // BL
            new Leg( 1, BACK_LEG_IDX, false)   // BR
        ];
        
        for (let leg of this.legs) {
            leg.plantedPos = startPos.add(new Vec2(leg.side * 40.0, 0.0));
        }

        this.opacityMultiplier = 1.0;
    }

    update(dt, targetPos) {
        // 1. Update Head
        let headPos = this.positions[0];
        let toTarget = targetPos.sub(headPos);
        let distToTarget = toTarget.mag();
        
        if (distToTarget > 0) {
            let speedFactor = Math.min(distToTarget / 110.0, 1.0);
            let desiredVel = toTarget.norm().mult(MAX_SPEED * speedFactor);
            let accel = desiredVel.sub(this.velocity).mult(HEAD_STIFFNESS);
            this.velocity = this.velocity.add(accel.mult(dt));
        }
        
        let headMove = this.velocity.mult(dt);
        this.positions[0] = this.positions[0].add(headMove);
        
        let speed = this.velocity.mag();
        this.distanceTraveled += speed * dt;
        
        if (speed > 1.0) {
            this.angles[0] = Math.atan2(this.velocity.y, this.velocity.x);
        }

        // 2. Update Spine
        for (let i = 1; i < NUM_SEGMENTS; i++) {
            let prevPos = this.positions[i - 1];
            let prevAngle = this.angles[i - 1];
            let currPos = this.positions[i];
            
            let diff = prevPos.sub(currPos);
            let dist = diff.mag();
            
            let rawAngle = dist > 0 ? Math.atan2(diff.y, diff.x) : this.angles[i];
            
            if (i > Math.floor(NUM_SEGMENTS / 3)) {
                let wavePhase = this.distanceTraveled * TAIL_WIGGLE_FREQ - (i * 0.4);
                let amplitudeScale = Math.pow(i / NUM_SEGMENTS, 2);
                let waveOffset = Math.sin(wavePhase) * TAIL_WIGGLE_AMP * amplitudeScale;
                rawAngle += waveOffset;
            }

            let constrainedAngle = limitAngle(rawAngle, prevAngle, MAX_TURN_ANGLE);
            this.angles[i] = constrainedAngle;
            
            let direction = new Vec2(Math.cos(constrainedAngle), Math.sin(constrainedAngle));
            this.positions[i] = prevPos.sub(direction.mult(SEGMENT_LENGTH));
        }

        // 3. Update Legs
        this.updateLegs(dt);
    }

    updateLegs(dt) {
        let group1 = [this.legs[0], this.legs[3]]; // FL, BR
        let group2 = [this.legs[1], this.legs[2]]; // FR, BL
        
        let g1Stepping = group1.some(l => l.isStepping);
        let g2Stepping = group2.some(l => l.isStepping);
        
        for (let i = 0; i < this.legs.length; i++) {
            let leg = this.legs[i];
            
            let spinePos = this.positions[leg.attachIdx];
            let spineAngle = this.angles[leg.attachIdx];
            let rightVec = new Vec2(Math.cos(spineAngle + Math.PI/2), Math.sin(spineAngle + Math.PI/2));
            let hipPos = spinePos.add(rightVec.mult(SPINE_BASE_RAD * 0.8 * leg.side));
            
            let idealPos = leg.updateIdealStance(hipPos, spineAngle, this.velocity);
            let distToIdeal = idealPos.sub(leg.plantedPos).mag();
            
            let isGroup1 = (i === 0 || i === 3);
            let canStep = false;
            
            if (distToIdeal > STEP_THRESHOLD && !leg.isStepping) {
                if (isGroup1 && !g2Stepping) canStep = true;
                else if (!isGroup1 && !g1Stepping) canStep = true;
            }
            
            if (canStep) {
                leg.isStepping = true;
                leg.stepTimer = 0.0;
                leg.stepStartPos = leg.plantedPos.copy();
                leg.stepTargetPos = idealPos.add(this.velocity.mult(0.15));
            }
            
            leg.step(dt);
        }
    }

    draw(ctx) {
        const alpha = Math.max(0.15, Math.min(1.0, this.opacityMultiplier));

        // -------------------------------------------------------------
        // Pass 1: Articulated Holographic Legs
        // -------------------------------------------------------------
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let leg of this.legs) {
            let spinePos = this.positions[leg.attachIdx];
            let spineAngle = this.angles[leg.attachIdx];
            let rightVec = new Vec2(Math.cos(spineAngle + Math.PI/2), Math.sin(spineAngle + Math.PI/2));
            let hipPos = spinePos.add(rightVec.mult(SPINE_BASE_RAD * 0.5 * leg.side));
            
            let ik = solve2BoneIK(hipPos, leg.plantedPos, leg.L1, leg.L2, leg.bendDir);
            let kneePos = ik.knee;
            let footPos = ik.target;

            // Outer subtle glow stroke (thicker, translucent)
            ctx.lineWidth = 5;
            ctx.strokeStyle = `rgba(32, 227, 178, ${0.18 * alpha})`;
            ctx.beginPath();
            ctx.moveTo(hipPos.x, hipPos.y);
            ctx.lineTo(kneePos.x, kneePos.y);
            ctx.lineTo(footPos.x, footPos.y);
            ctx.stroke();

            // Inner crisp laser bone stroke
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = `rgba(80, 250, 195, ${0.75 * alpha})`;
            ctx.beginPath();
            ctx.moveTo(hipPos.x, hipPos.y);
            ctx.lineTo(kneePos.x, kneePos.y);
            ctx.lineTo(footPos.x, footPos.y);
            ctx.stroke();

            // Knee Joint Ring & Core
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = `rgba(0, 240, 180, ${0.85 * alpha})`;
            ctx.beginPath();
            ctx.arc(kneePos.x, kneePos.y, 3.2, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = `rgba(220, 255, 245, ${0.9 * alpha})`;
            ctx.beginPath();
            ctx.arc(kneePos.x, kneePos.y, 1.2, 0, Math.PI * 2);
            ctx.fill();

            // Foot Pod / Claws
            let footDir = footPos.sub(kneePos).norm();
            let perpDir = new Vec2(-footDir.y, footDir.x);

            const toeLengths = [8, 10, 8];
            const toeSpreads = [-0.6, 0.0, 0.6];
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = `rgba(50, 230, 180, ${0.7 * alpha})`;

            for (let t = 0; t < 3; t++) {
                let spread = perpDir.mult(toeSpreads[t] * 5);
                let toeVec = footDir.mult(toeLengths[t]).add(spread);
                let toeTip = footPos.add(toeVec);
                ctx.beginPath();
                ctx.moveTo(footPos.x, footPos.y);
                ctx.lineTo(toeTip.x, toeTip.y);
                ctx.stroke();
            }

            // Foot contact ring
            ctx.fillStyle = `rgba(32, 227, 178, ${0.4 * alpha})`;
            ctx.beginPath();
            ctx.arc(footPos.x, footPos.y, 2.0, 0, Math.PI * 2);
            ctx.fill();
        }

        // -------------------------------------------------------------
        // Pass 2: Holographic Segment Discs & Ribs (Tail to Head)
        // -------------------------------------------------------------
        for (let i = NUM_SEGMENTS - 1; i >= 0; i--) {
            let pos = this.positions[i];
            let radius;
            
            if (i === 0) {
                radius = SPINE_BASE_RAD * 1.25; // Sculpted head
            } else {
                let progress = i / (NUM_SEGMENTS - 1);
                let factor = Math.sin((1.0 - progress) * Math.PI);
                radius = Math.max(3.0, SPINE_BASE_RAD * (0.32 + 0.78 * factor));
            }

            let depthRatio = i / (NUM_SEGMENTS - 1);
            let segmentAlpha = (1.0 - depthRatio * 0.45) * alpha;

            // Semi-transparent luminous body disc
            ctx.fillStyle = `rgba(16, 185, 129, ${0.12 * segmentAlpha})`;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
            ctx.fill();

            // Holographic perimeter rim
            ctx.lineWidth = 1.0;
            ctx.strokeStyle = `rgba(78, 242, 179, ${0.5 * segmentAlpha})`;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
            ctx.stroke();

            // Inner luminous node for key body segments
            if (i % 2 === 0 || i === 0) {
                ctx.fillStyle = `rgba(180, 255, 230, ${0.6 * segmentAlpha})`;
                ctx.beginPath();
                ctx.arc(pos.x, pos.y, Math.max(1.5, radius * 0.28), 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // -------------------------------------------------------------
        // Pass 3: Central Neural Spine Line
        // -------------------------------------------------------------
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = `rgba(130, 255, 215, ${0.65 * alpha})`;
        ctx.beginPath();
        for (let i = 0; i < NUM_SEGMENTS; i++) {
            let pos = this.positions[i];
            if (i === 0) ctx.moveTo(pos.x, pos.y);
            else ctx.lineTo(pos.x, pos.y);
        }
        ctx.stroke();

        // -------------------------------------------------------------
        // Pass 4: Holographic Eyes & Head Profile
        // -------------------------------------------------------------
        let headPos = this.positions[0];
        let headAngle = this.angles[0];
        let rightVec = new Vec2(Math.cos(headAngle + Math.PI/2), Math.sin(headAngle + Math.PI/2));
        let forwardVec = new Vec2(Math.cos(headAngle), Math.sin(headAngle));
        
        let leftEye = headPos.sub(rightVec.mult(SPINE_BASE_RAD * 0.72)).add(forwardVec.mult(5.0));
        let rightEye = headPos.add(rightVec.mult(SPINE_BASE_RAD * 0.72)).add(forwardVec.mult(5.0));
        
        // Eye outer ocular ring
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = `rgba(0, 240, 180, ${0.9 * alpha})`;
        ctx.beginPath();
        ctx.arc(leftEye.x, leftEye.y, 3.6, 0, Math.PI * 2);
        ctx.arc(rightEye.x, rightEye.y, 3.6, 0, Math.PI * 2);
        ctx.stroke();

        // Inner glowing iris (Mint / Electric Cyan)
        ctx.fillStyle = `rgba(80, 255, 210, ${0.85 * alpha})`;
        ctx.beginPath();
        ctx.arc(leftEye.x, leftEye.y, 2.2, 0, Math.PI * 2);
        ctx.arc(rightEye.x, rightEye.y, 2.2, 0, Math.PI * 2);
        ctx.fill();

        // Focused Pupil Core oriented along forward vector
        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * alpha})`;
        ctx.beginPath();
        ctx.arc(leftEye.x + forwardVec.x * 1.0, leftEye.y + forwardVec.y * 1.0, 1.0, 0, Math.PI * 2);
        ctx.arc(rightEye.x + forwardVec.x * 1.0, rightEye.y + forwardVec.y * 1.0, 1.0, 0, Math.PI * 2);
        ctx.fill();
    }
}

// -----------------------------------------------------------------------------
// Simulation Runtime & Canvas Integration
// -----------------------------------------------------------------------------
(function initLizardSimulation() {
    if (window.__lizardSimulationActive) return;
    window.__lizardSimulationActive = true;

    const canvas = document.getElementById("simCanvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let lizard = null;
    let lastTime = 0;
    let isTabVisible = true;
    let prefersReducedMotion = false;

    // Pointer state: defaults to right-hand workspace so headline on left is unobstructed
    let pointerPos = new Vec2(window.innerWidth * 0.72, window.innerHeight * 0.38);
    let targetPos = pointerPos.copy();
    let isUserActive = false;
    let lastUserMoveTime = performance.now();

    // Ambient floating wander cycle (for when pointer is idle or on mobile)
    let wanderPhase = 0;

    // Check prefers-reduced-motion
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    prefersReducedMotion = motionQuery.matches;
    motionQuery.addEventListener("change", (e) => {
        prefersReducedMotion = e.matches;
    });

    function resizeCanvas() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        canvas.width = width;
        canvas.height = height;

        if (!lizard) {
            lizard = new Lizard(new Vec2(width * 0.72, height * 0.38));
        }
    }

    window.addEventListener("resize", resizeCanvas, { passive: true });
    resizeCanvas();

    // Mouse movement
    window.addEventListener("mousemove", (e) => {
        pointerPos.x = e.clientX;
        pointerPos.y = e.clientY;
        targetPos = pointerPos.copy();
        isUserActive = true;
        lastUserMoveTime = performance.now();
    }, { passive: true });

    // Touch movement for mobile/tablet
    window.addEventListener("touchmove", (e) => {
        if (e.touches && e.touches.length > 0) {
            pointerPos.x = e.touches[0].clientX;
            pointerPos.y = e.touches[0].clientY;
            targetPos = pointerPos.copy();
            isUserActive = true;
            lastUserMoveTime = performance.now();
        }
    }, { passive: true });

    // Page visibility to prevent CPU burn and delta spikes
    document.addEventListener("visibilitychange", () => {
        isTabVisible = !document.hidden;
        if (isTabVisible) {
            lastTime = performance.now();
        }
    });

    // Reading & Scroll Awareness:
    // When visitors are scrolling through deep reading sections, dial back lizard speed and opacity
    function updateReadingState() {
        if (!lizard) return;

        const scrollY = window.scrollY || window.pageYOffset || 0;
        const windowHeight = window.innerHeight;
        
        if (scrollY < windowHeight * 0.5) {
            lizard.opacityMultiplier = 1.0;
        } else {
            lizard.opacityMultiplier = 0.55;
        }
    }

    window.addEventListener("scroll", updateReadingState, { passive: true });

    // Animation Loop
    function animate(timestamp) {
        if (!isTabVisible) {
            requestAnimationFrame(animate);
            return;
        }

        if (!lastTime) lastTime = timestamp;
        let dt = (timestamp - lastTime) / 1000.0;
        lastTime = timestamp;

        // Clamp delta time to avoid physics explosion
        if (dt > 0.08) dt = 0.08;

        if (prefersReducedMotion) {
            dt = dt * 0.15;
        }

        // Ambient mode check: if idle for > 2.5s, create subtle slow wandering drift
        const now = performance.now();
        const timeSinceUser = (now - lastUserMoveTime) / 1000.0;

        if (timeSinceUser > 2.5) {
            isUserActive = false;
            wanderPhase += dt * 0.4;

            const rx = Math.min(window.innerWidth * 0.25, 240);
            const ry = Math.min(window.innerHeight * 0.2, 160);
            const anchorX = pointerPos.x;
            const anchorY = pointerPos.y;

            const wanderX = anchorX + Math.sin(wanderPhase) * rx;
            const wanderY = anchorY + Math.sin(wanderPhase * 1.8) * (ry * 0.5);

            targetPos.x += (wanderX - targetPos.x) * (dt * 1.4);
            targetPos.y += (wanderY - targetPos.y) * (dt * 1.4);
        } else {
            targetPos = pointerPos.copy();
        }

        // 1. Transparent canvas clearing (NO opaque repaint)
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 2. Update and render specimen
        if (lizard) {
            lizard.update(dt, targetPos);
            lizard.draw(ctx);
        }

        requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
})();
