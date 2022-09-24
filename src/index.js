
function drawBall(xpos,ypos,num,color){
    let c = document.getElementById("gameCanvas");
    let ctx = c.getContext("2d");
    ctx.beginPath();
    //ctrX, ctrY, rad, 0, 2*pi,false
    let x_pos = xpos;
    let y_pos = ypos;
    let size = 10;
    //draw a blue circle
    ctx.arc(x_pos, y_pos, size, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    //draw a circle around it
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#003300';
    ctx.stroke();
    ctx.beginPath();
    //draw a white circle
    ctx.arc(x_pos, y_pos, size * .45, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    //draw a number on it
    ctx.font = 'bold 5pt Calibri';
    ctx.fillStyle = '#0e0e0c';
    ctx.fillText(num, x_pos*.98, y_pos*1.05, size);
    //draw a circle around it
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#003300';
    ctx.stroke();

}
function main(){
    width = 800;
    height = 400;
    drawBall(200,100,2,'blue')
    drawBall(90,50,1,'red')
}

main();