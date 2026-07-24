const canvas = document.getElementById('bgCanvas');
const ctx = canvas.getContext('2d');

const blockSize = 32;
let width, height, gridsizeX, gridsizeY;

// resize
function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    gridsizeX = Math.floor(width/blockSize);
    gridsizeY = Math.floor(height/blockSize);
}
window.addEventListener('resize', resize);
resize();

// Block puzzle shape matrices (1 = filled block, 0 = empty)
const SHAPES = [
    // 2x2 Square
    [[1, 1], 
    [1, 1]],
    // L-Shape
    [[1, 0], 
    [1, 0], 
    [1, 1]],
    // Reverse L
    [[0, 1], 
    [0, 1], 
    [1, 1]],
    // Line of 4
    [[1, 1, 1, 1]],
    // T-Shape
    [[1, 1, 1], 
    [0, 1, 0]],
    // Sqigle
    [[1, 1, 0],
    [0, 1, 1]],
    // Corner (2x2 with 1 missing)
    [[1, 1], 
    [1, 0]],

    [[0, 1], 
    [1, 1]]
];
const COLORS = [
    // Original Colors
    '#ff4757', // Red
    '#2ed573', // Green
    '#1e90ff', // Blue
    '#ffa502', // Orange
    '#eccc68', // Yellow
    '#a55eea', // Purple
    '#00d2d3', // Cyan
];

// Animated Piece class
class FallingShape {
    constructor(shape, color, x, y) {
        this.x = x;
        this.reset(shape, color, y);
    }
    reset(shape, color, y,) {
        this.shape = shape;
        this.color = color;
        this.y = y;
    }
    update() {
        this.y += 1;
        if(this.y > (height + (this.shape.length * blockSize))) {
            const newShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
            this.reset(
                newShape,
                COLORS[Math.floor(Math.random() * COLORS.length)],
                0 - (newShape.length * blockSize)
            );
        }
    }
    draw() {
        for(let i = 0; i < this.shape.length; i++) {
            for(let j = 0; j < this.shape[i].length; j++) {
                if (this.shape[i][j] === 1) {
                    let x = this.x + (j * blockSize);
                    let y = this.y + (i * blockSize);
                    ctx.fillStyle = this.color;
                    ctx.fillRect(x, y, blockSize, blockSize);
                }
            }
        }
        
    }
}

// init
const pieces = [];
let nextSkip = 4;
let currentCol = 0;
while(currentCol * blockSize < width) {
    for(let i = 0; i < Math.ceil(Math.random() * 1.05); i++) {
        pieces.push(new FallingShape(
            SHAPES[Math.floor(Math.random() * SHAPES.length)],
            COLORS[Math.floor(Math.random() * COLORS.length)],
            currentCol * blockSize,
            Math.floor(Math.random() * gridsizeY) * blockSize
        ));
    }
    currentCol += nextSkip;
}

// Animation Loop
function animate() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, width, height);

    pieces.forEach(piece => {
        piece.update();
        piece.draw();
    });

    requestAnimationFrame(animate);
}
animate();