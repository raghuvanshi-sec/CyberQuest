/**
 * CyberQuest Background Animation
 * Theme: Cyber Network (Constellations)
 * Description: Floating nodes connected by lines, interactive with mouse.
 */

document.addEventListener('DOMContentLoaded', () => {
    // Create canvas if it doesn't exist
    if (!document.getElementById('bg-canvas')) {
        const canvas = document.createElement('canvas');
        canvas.id = 'bg-canvas';
        document.body.prepend(canvas);
        
        // Add overlay if desired
        const overlay = document.createElement('div');
        overlay.className = 'bg-overlay';
        document.body.prepend(overlay);
    }

    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');

    let width, height;
    let particles = [];
    
    // Configuration
    const config = {
        particleCount: 80, // Number of nodes
        connectionDistance: 150, // Max distance to draw line
        mouseDistance: 200, // Mouse interaction radius
        baseColor: 'rgba(0, 255, 136, ', // Cyber Green (#00ff88)
        secondaryColor: 'rgba(0, 170, 255, ', // Cyber Blue (#00aaff)
        speed: 0.5 // Movement speed
    };

    // Resize handler
    function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = width;
        canvas.height = height;
        
        // Adjust particle count for mobile
        if (width < 768) {
            config.particleCount = 40;
            config.connectionDistance = 100;
        } else {
            config.particleCount = 80;
            config.connectionDistance = 150;
        }
        
        initParticles();
    }

    // Mouse tracking
    const mouse = { x: null, y: null };
    window.addEventListener('mousemove', (e) => {
        mouse.x = e.x;
        mouse.y = e.y;
    });
    window.addEventListener('mouseleave', () => {
        mouse.x = null;
        mouse.y = null;
    });

    // Particle Class
    class Particle {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.vx = (Math.random() - 0.5) * config.speed;
            this.vy = (Math.random() - 0.5) * config.speed;
            this.size = Math.random() * 2 + 1;
            // distinct colors
            this.color = Math.random() > 0.5 ? config.baseColor : config.secondaryColor;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            // Bounce off edges
            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;

            // Mouse interaction
            if (mouse.x != null) {
                const dx = mouse.x - this.x;
                const dy = mouse.y - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < config.mouseDistance) {
                    const forceDirectionX = dx / distance;
                    const forceDirectionY = dy / distance;
                    const force = (config.mouseDistance - distance) / config.mouseDistance;
                    
                    // Repel slightly
                    const directionX = forceDirectionX * force * 1; // Strength
                    const directionY = forceDirectionY * force * 1;

                    this.vx -= directionX * 0.05;
                    this.vy -= directionY * 0.05;
                }
            }
        }

        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = this.color + '0.8)';
            ctx.fill();
        }
    }

    function initParticles() {
        particles = [];
        for (let i = 0; i < config.particleCount; i++) {
            particles.push(new Particle());
        }
    }

    function animate() {
        ctx.clearRect(0, 0, width, height);

        // Update and draw particles
        for (let i = 0; i < particles.length; i++) {
            particles[i].update();
            particles[i].draw();

            // Draw connections
            for (let j = i; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);

                if (distance < config.connectionDistance) {
                    ctx.beginPath();
                    const opacity = 1 - (distance / config.connectionDistance);
                    ctx.strokeStyle = `rgba(100, 200, 255, ${opacity * 0.2})`; // Subtle connection line
                    ctx.lineWidth = 1;
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }

        requestAnimationFrame(animate);
    }

    window.addEventListener('resize', resize);
    resize();
    animate();
});
