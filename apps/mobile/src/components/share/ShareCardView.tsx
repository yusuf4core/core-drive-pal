// Draws a share card's scene as one SVG: the same drawing on screen and in the saved image.
import { partForRegion } from "@4core/core/muscle-map";
import { type ReactElement, type Ref } from "react";
import { bodyBack } from "react-native-body-highlighter/dist/assets/bodyBack";
import { bodyFemaleBack } from "react-native-body-highlighter/dist/assets/bodyFemaleBack";
import { bodyFemaleFront } from "react-native-body-highlighter/dist/assets/bodyFemaleFront";
import { bodyFront } from "react-native-body-highlighter/dist/assets/bodyFront";
import Svg, { Defs, Ellipse, G, Image, LinearGradient, Path, Rect, Stop, Text } from "react-native-svg";
import { FOUR_PATH } from "@/components/FourMark";
import { leagueArt } from "@/components/league/art";
import { BadgeArt } from "@/components/league/LeagueBadge";
import type { Node, Paint, Scene } from "./scene";

const LOGOS = { white: require("../../../assets/images/logo-white.png"), black: require("../../../assets/images/logo-black.png") };

// Each body's frame in the diagram's own units: where it starts, and its size.
const BODIES = {
  male: { front: { parts: bodyFront, x: 0, y: 0, h: 1448 }, back: { parts: bodyBack, x: 724, y: 0, h: 1448 } },
  female: { front: { parts: bodyFemaleFront, x: -50, y: -40, h: 1538 }, back: { parts: bodyFemaleBack, x: 756, y: 0, h: 1448 } },
} as const;

const paint = (p: Paint) => ({
  fill: p.fill ?? "none",
  opacity: p.opacity ?? 1,
  ...(p.stroke ? { stroke: p.stroke, strokeWidth: p.strokeWidth ?? 1 } : {}),
  ...(p.round ? { strokeLinecap: "round" as const, strokeLinejoin: "round" as const } : {}),
  ...(p.dash ? { strokeDasharray: [p.dash, p.dash], strokeDashoffset: p.dashOffset ?? 0 } : {}),
});

type DrawOptions = { photo: string | null; body: "male" | "female"; onImage?: ((key: string) => void) | undefined };

function draw(n: Node, key: string, o: DrawOptions): ReactElement | null {
  switch (n.kind) {
    case "rect":
      return <Rect key={key} x={n.x} y={n.y} width={n.w} height={n.h} rx={n.r ?? 0} {...paint(n)} />;
    case "ellipse":
      return <Ellipse key={key} cx={n.cx} cy={n.cy} rx={n.rx} ry={n.ry} {...paint(n)} />;
    case "path":
      return <Path key={key} d={n.d} {...paint(n)} />;
    case "text":
      return <Text key={key} x={n.x} y={n.y} fontFamily={n.font} fontSize={n.size} fill={n.fill} textAnchor={n.anchor ?? "start"}>{n.text}</Text>;
    case "fade":
      return (
        <G key={key}>
          <Defs>
            <LinearGradient id={key} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={n.colour} stopOpacity={n.from} />
              <Stop offset="1" stopColor={n.colour} stopOpacity={n.to} />
            </LinearGradient>
          </Defs>
          <Rect x={n.x} y={n.y} width={n.w} height={n.h} fill={`url(#${key})`} />
        </G>
      );
    case "logo":
      return <Image key={key} x={n.x} y={n.y} width={n.w} height={n.h} href={LOGOS[n.ink]} onLoad={() => o.onImage?.(key)} preserveAspectRatio="xMinYMid meet" />;
    case "photo":
      return o.photo ? <Image key={key} x={0} y={0} width={n.w} height={n.h} href={{ uri: o.photo }} onLoad={() => o.onImage?.(key)} preserveAspectRatio="xMidYMid slice" /> : null;
    case "badge":
      return <G key={key} transform={`translate(${n.x} ${n.y}) scale(${n.size / 100})`}><BadgeArt art={leagueArt(n.tier, FOUR_PATH)} name={key} /></G>;
    case "group":
      return <G key={key} transform={`translate(${n.x} ${n.y}) scale(${n.scale})`}>{n.nodes.map((x, i) => draw(x, `${key}-${i}`, o))}</G>;
    case "body": {
      const b = BODIES[o.body][n.side];
      const scale = n.h / b.h;
      return (
        <G key={key} transform={`translate(${n.x - b.x * scale} ${n.y - b.y * scale}) scale(${scale})`}>
          {b.parts.map((part, i) => {
            if (part.slug === "hair" && n.side === "front") return null;
            const shade = n.shades.findLast(({ region }) => {
              const at = partForRegion(region);
              return at !== null && at.part === part.slug && (at.side === "both" || at.side === n.side);
            });
            return [...(part.path?.common ?? []), ...(part.path?.left ?? []), ...(part.path?.right ?? [])].map((d, j) => <Path key={`${i}-${j}`} d={d} fill={shade?.color ?? n.empty} stroke={n.line} strokeWidth={0.8} />);
          })}
        </G>
      );
    }
  }
}

type Props = { scene: Scene; width: number; photo?: string | null; body: "male" | "female"; label?: string; svgRef?: Ref<Svg>; name: string; /** Called as each picture in the card finishes loading. */ onImage?: (key: string) => void };

/** How many pictures a card holds, to know when all have loaded. */
export const imagesIn = (scene: Scene) => scene.nodes.filter((n) => n.kind === "logo" || n.kind === "photo").length;

/** A card at a width in points. `name` keeps its gradients apart from other cards on screen. */
export function ShareCardView({ scene, width, photo = null, body, label, svgRef, name, onImage }: Props) {
  return (
    <Svg ref={svgRef} width={width} height={(width * scene.height) / scene.width} viewBox={`0 0 ${scene.width} ${scene.height}`} accessible={Boolean(label)} accessibilityLabel={label}>
      {scene.nodes.map((n, i) => draw(n, `${name}-${i}`, { photo, body, onImage }))}
    </Svg>
  );
}
