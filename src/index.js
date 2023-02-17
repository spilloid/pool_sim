class BallBuilder {
    constructor(x, y) {
      this.ball = {};
      this.ball.x = x;
      this.ball.y = y;
    }
  
    withVelocity(vx, vy) {
      this.ball.vx = vx;
      this.ball.vy = vy;
      return this;
    }
  
    withRadius(radius) {
      this.ball.radius = radius;
      return this;
    }
  
    withColor(color) {
      this.ball.color = color;
      return this;
    }
  
    build() {
      return this.ball;
    }
  }
  
  class Game {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      this.context = this.canvas.getContext("2d");
      this.canvas.width = window.innerWidth;
      this.canvas.height = window.innerHeight;
      this.balls = [];
      this.addEventListeners();
    }
  
    addEventListeners() {
      this.canvas.addEventListener("click", (event) => {
        const x = event.offsetX;
        const y = event.offsetY;
        const ball = new BallBuilder(x, y).withVelocity(0, 5).withRadius(20).withColor("green").build();
        this.addBall(ball);
      });
    }
  
    addBall(ball) {
      this.balls.push(ball);
    }
  
    draw() {
      this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.balls.forEach((ball) => {
        this.context.fillStyle = ball.color;
        this.context.beginPath();
        this.context.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2, true);
        this.context.fill();
        this.context.closePath();
      });
    }
  
    update() {
      this.balls.forEach((ball) => {
        ball.x += ball.vx;
        ball.y += ball.vy;
  
        if (ball.x + ball.radius > this.canvas.width || ball.x - ball.radius < 0) {
          ball.vx = -ball.vx;
        }
  
        if (ball.y + ball.radius > this.canvas.height || ball.y - ball.radius < 0) {
          ball.vy = -ball.vy;
        }
      });
    }
  
    start() {
      setInterval(() => {
        this.update();
        this.draw();
      }, 16);
    }
  }
  
  const game = new Game("canvas");
  game.start();
  