import { forwardRef } from 'react';
import type { Cell, GeneratedMap } from '@dnd55/shared';

// Desenho do mapa em SVG, com cores de papel (iguais no tema escuro e na impressão).
const C = 20; // pixels por célula
const COLORS = {
  wall: '#2b2520',
  floor: '#efe6d2',
  grass: '#dfe6c8',
  grid: 'rgba(60, 45, 30, 0.18)',
  door: '#8b5a2b',
  secret: '#7d3c98',
  trap: '#c0392b',
  water: '#8fbcd9',
  tree: '#4f7a3a',
  rock: '#8a857c',
  label: '#2b2520',
};

const isOpen = (c: Cell) => c !== '#';

export const MapSvg = forwardRef<SVGSVGElement, { map: GeneratedMap; outdoor: boolean; grid: boolean; gm: boolean }>(
  function MapSvg({ map, outdoor, grid, gm }, ref) {
    const { width, height, cells } = map;
    const ground = outdoor ? COLORS.grass : COLORS.floor;
    const shapes: React.ReactNode[] = [];
    cells.forEach((row, y) =>
      row.forEach((c, x) => {
        if (!isOpen(c)) return;
        const k = `${x},${y}`;
        const px = x * C;
        const py = y * C;
        shapes.push(<rect key={`f${k}`} x={px} y={py} width={C} height={C} fill={c === 'w' ? COLORS.water : ground} />);
        if (c === 'd' || c === 's') {
          // Porta atravessada no sentido da passagem (paredes dos lados).
          const horizontal = cells[y]?.[x - 1] === '#' && cells[y]?.[x + 1] === '#';
          const color = c === 's' ? COLORS.secret : COLORS.door;
          shapes.push(
            horizontal ? (
              <rect key={`d${k}`} x={px + 2} y={py + C * 0.35} width={C - 4} height={C * 0.3} fill={color} rx={2} />
            ) : (
              <rect key={`d${k}`} x={px + C * 0.35} y={py + 2} width={C * 0.3} height={C - 4} fill={color} rx={2} />
            ),
          );
          if (c === 's')
            shapes.push(
              <text
                key={`s${k}`}
                x={px + C / 2}
                y={py + C / 2 + 4}
                fontSize={11}
                fontWeight={700}
                textAnchor="middle"
                fill="#fff"
              >
                S
              </text>,
            );
        }
        if (c === 'x' && gm)
          shapes.push(
            <path
              key={`x${k}`}
              d={`M${px + 5} ${py + 5}L${px + C - 5} ${py + C - 5}M${px + C - 5} ${py + 5}L${px + 5} ${py + C - 5}`}
              stroke={COLORS.trap}
              strokeWidth={2.5}
            />,
          );
        if (c === 't')
          shapes.push(<circle key={`t${k}`} cx={px + C / 2} cy={py + C / 2} r={C * 0.42} fill={COLORS.tree} />);
        if (c === 'r')
          shapes.push(<circle key={`r${k}`} cx={px + C / 2} cy={py + C / 2} r={C * 0.3} fill={COLORS.rock} />);
      }),
    );
    const lines: React.ReactNode[] = [];
    if (grid) {
      for (let x = 1; x < width; x++)
        lines.push(
          <line key={`gx${x}`} x1={x * C} y1={0} x2={x * C} y2={height * C} stroke={COLORS.grid} strokeWidth={1} />,
        );
      for (let y = 1; y < height; y++)
        lines.push(
          <line key={`gy${y}`} x1={0} y1={y * C} x2={width * C} y2={y * C} stroke={COLORS.grid} strokeWidth={1} />,
        );
    }
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${width * C} ${height * C}`}
        width={width * C}
        height={height * C}
        className="map-svg"
      >
        <rect width={width * C} height={height * C} fill={outdoor ? COLORS.grass : COLORS.wall} />
        {shapes}
        {lines}
        {map.areas.map((a) => (
          <g key={`a${a.n}`}>
            <circle
              cx={a.x * C + C / 2}
              cy={a.y * C + C / 2}
              r={C * 0.62}
              fill="#fff"
              stroke={COLORS.label}
              strokeWidth={1.5}
            />
            <text
              x={a.x * C + C / 2}
              y={a.y * C + C / 2 + 4.5}
              fontSize={13}
              fontWeight={700}
              fontFamily="Georgia, serif"
              textAnchor="middle"
              fill={COLORS.label}
            >
              {a.n}
            </text>
          </g>
        ))}
      </svg>
    );
  },
);

// Baixa o SVG como PNG (2× para ficar nítido).
export async function downloadPng(svg: SVGSVGElement, fileName: string) {
  const xml = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    await new Promise((ok, fail) => {
      img.onload = ok;
      img.onerror = fail;
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = svg.width.baseVal.value * 2;
    canvas.height = svg.height.baseVal.value * 2;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(2, 2);
    ctx.drawImage(img, 0, 0);
    const png = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(png);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
