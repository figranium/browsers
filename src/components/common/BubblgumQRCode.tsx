import { useLayoutEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';

/** A themed QR code with rounded modules and a built-in four-module quiet zone. */
export default function BubblgumQRCode({ value, title }: { value: string; title: string }) {
    const svgRef = useRef<SVGSVGElement>(null);

    useLayoutEffect(() => {
        const path = svgRef.current?.querySelector('path:last-of-type');
        const source = path?.getAttribute('d');
        if (!path || !source) return;
        // qrcode.react encodes each horizontal run as a one-module-high rectangle.
        // Convert the runs into individual rounded modules without changing the data.
        const runs = [...source.matchAll(/M(\d+)[ ,](\d+)\s*h(\d+)v1H\d+z/g)];
        if (!runs.length) return;
        const cells = new Set<string>();
        for (const [, start, row, length] of runs) {
            for (let x = Number(start); x < Number(start) + Number(length); x++) cells.add(`${x},${row}`);
        }
        const filled = (x: number, y: number) => cells.has(`${x},${y}`);
        const modules: string[] = [];
        for (const cell of cells) {
            const [x, y] = cell.split(',').map(Number);
            const r = 0.42;
            const tl = !filled(x - 1, y) && !filled(x, y - 1) ? r : 0;
            const tr = !filled(x + 1, y) && !filled(x, y - 1) ? r : 0;
            const br = !filled(x + 1, y) && !filled(x, y + 1) ? r : 0;
            const bl = !filled(x - 1, y) && !filled(x, y + 1) ? r : 0;
            modules.push(`M${x + tl} ${y}H${x + 1 - tr}Q${x + 1} ${y} ${x + 1} ${y + tr}V${y + 1 - br}Q${x + 1} ${y + 1} ${x + 1 - br} ${y + 1}H${x + bl}Q${x} ${y + 1} ${x} ${y + 1 - bl}V${y + tl}Q${x} ${y} ${x + tl} ${y}Z`);
        }
        path.setAttribute('d', modules.join(''));
    }, [value]);

    return <QRCodeSVG ref={svgRef} className="bubblgum-qr" value={value} size={224} level="H" marginSize={4} title={title} />;
}
