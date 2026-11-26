import type { AkashicObjectPoint } from './akashic-gifts'

type Vertex = [number, number, number]
/** A thick five-point star with front/back facets and closed side walls. */
export function createAkashicStar(): AkashicObjectPoint[] {
  const points: AkashicObjectPoint[] = [], radius=.067
  const perimeter: Vertex[] = Array.from({length:10},(_,i)=>{
    const angle=-Math.PI/2+i*Math.PI/5,r=i%2?.44:1
    return [Math.cos(angle)*radius*r/.525,Math.sin(angle)*radius*r,0]
  })
  const face=(a:Vertex,b:Vertex,c:Vertex)=>{
    // Normals account for the different horizontal/vertical coordinate units.
    const u=[(b[0]-a[0])*.525,b[1]-a[1],(b[2]-a[2])*.525],v=[(c[0]-a[0])*.525,c[1]-a[1],(c[2]-a[2])*.525]
    const n=[u[1]!*v[2]!-u[2]!*v[1]!,u[2]!*v[0]!-u[0]!*v[2]!,u[0]!*v[1]!-u[1]!*v[0]!],length=Math.hypot(...n)
    for(let row=0;row<=16;row++)for(let col=0;col<=16-row;col++){
      const s=row/16,t=col/16,r=1-s-t
      points.push({x:a[0]*r+b[0]*s+c[0]*t,y:a[1]*r+b[1]*s+c[1]*t-.018,z:a[2]*r+b[2]*s+c[2]*t,nx:n[0]!/length,ny:n[1]!/length,nz:n[2]!/length,material:'star',seed:points.length+50000})
    }
  }
  for(let i=0;i<10;i++){
    const a=perimeter[i]!,b=perimeter[(i+1)%10]!,af:Vertex=[a[0],a[1],.014],bf:Vertex=[b[0],b[1],.014],ab:Vertex=[a[0],a[1],-.014],bb:Vertex=[b[0],b[1],-.014]
    face([0,0,.068],af,bf)
    face([0,0,-.068],bb,ab)
    face(af,ab,bb);face(af,bb,bf)
  }
  return points
}
