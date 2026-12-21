const stains = new Map()

// A small, deterministic wood texture. The pattern stays local to the editor.
export function woodGrain(color) {
    if (stains.has(color)) return stains.get(color)
    const tile = document.createElement('canvas')
    tile.width=200
    tile.height=512
    const ctx=tile.getContext('2d')
    ctx.fillStyle=color
    ctx.fillRect(0,0,200,512)
    let seed=341
    const random=()=> (seed=seed*16807%2147483647)/2147483647
    for (let i=0;i<580;i++) {
        const x=random()*200
        ctx.strokeStyle=random()>.48?'#64361b':'#fff4d5'
        ctx.globalAlpha=.015+random()*.085
        ctx.lineWidth=.2+random()**5*5
        ctx.beginPath()
        for (let y=0;y<=512;y+=8) {
            ctx.lineTo(x+Math.sin(y*Math.PI/128+x/40)*1.8+3*Math.sin(y*Math.PI/256+x/16)+random()*.6,y)
        }
        ctx.stroke()
    }
    stains.set(color,tile)
    return tile
}
