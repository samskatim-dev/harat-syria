import {Circle, Line, Node, Rect, Txt, makeScene2D} from '@motion-canvas/2d';
import {all, chain, createRef, easeInOutCubic, easeOutCubic, easeOutExpo, waitFor} from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  view.fill('#0b0504');

  const glow = createRef<Circle>();
  const streak = createRef<Rect>();
  const sceneA = createRef<Node>();
  const title = createRef<Txt>();
  const rule = createRef<Rect>();
  const sub = createRef<Txt>();
  const cap = createRef<Txt>();
  const wipe = createRef<Rect>();
  const sceneB = createRef<Node>();
  const w3 = createRef<Txt>();
  const w4 = createRef<Txt>();
  const cap2 = createRef<Txt>();
  const cs = [createRef<Line>(), createRef<Line>(), createRef<Line>(), createRef<Line>()];

  view.add(
    <Circle ref={glow} width={1300} height={1300} y={-120} fill={'#3a1a10'} opacity={0.75} />
  );
  view.add(
    <Rect ref={streak} width={460} height={2500} rotation={24} x={-820} y={-60} fill={'#f3c07a'} opacity={0} />
  );

  view.add(
    <Node ref={sceneA}>
      <Txt ref={title} text={'فَخْم'} fontFamily={'Lalezar'} fontSize={340} fill={'#f6e7d3'} y={420} opacity={0} />
      <Rect ref={rule} width={0} height={8} radius={4} y={40} fill={'#d98a4a'} />
      <Txt ref={sub} text={'بالكود'} fontFamily={'Cairo'} fontWeight={900} fontSize={108} letterSpacing={36} fill={'#e8b47c'} y={215} opacity={0} />
      <Txt ref={cap} text={'MOTION GRAPHICS TEST · 2027'} fontFamily={'Cairo'} fontWeight={700} fontSize={34} letterSpacing={10} fill={'#a67c5b'} y={255} opacity={0} />
    </Node>
  );

  view.add(
    <Node ref={sceneB} opacity={0}>
      <Line ref={cs[0]} points={[[-300, -690], [-420, -690], [-420, -570]]} stroke={'#f3c07a'} lineWidth={6} opacity={0} />
      <Line ref={cs[1]} points={[[300, -690], [420, -690], [420, -570]]} stroke={'#f3c07a'} lineWidth={6} opacity={0} />
      <Line ref={cs[2]} points={[[-300, 690], [-420, 690], [-420, 570]]} stroke={'#f3c07a'} lineWidth={6} opacity={0} />
      <Line ref={cs[3]} points={[[300, 690], [420, 690], [420, 570]]} stroke={'#f3c07a'} lineWidth={6} opacity={0} />
      <Txt ref={w3} text={'موشن'} fontFamily={'Lalezar'} fontSize={310} fill={'#f3c07a'} y={60} opacity={0} />
      <Txt ref={w4} text={'فَخْم'} fontFamily={'Lalezar'} fontSize={310} fill={'#f6e7d3'} y={360} x={190} opacity={0} />
      <Txt ref={cap2} text={'MOTION TEST'} fontFamily={'Cairo'} fontWeight={700} fontSize={34} letterSpacing={10} fill={'#a67c5b'} y={560} opacity={0} />
    </Node>
  );

  view.add(
    <Rect ref={wipe} width={1200} height={2520} x={-1190} fill={'#5a1712'} />
  );

  // ---- 0.00 -> 2.05
  yield* all(
    chain(waitFor(0.00), streak().x(900, 0.95, easeInOutCubic)),
    chain(waitFor(0.00), streak().opacity(0.9, 0.25)),
    chain(waitFor(0.12), all(title().y(-160, 0.9, easeOutExpo), title().opacity(1, 0.5))),
    chain(waitFor(0.72), rule().width(620, 0.6, easeOutCubic)),
    chain(waitFor(0.95), all(sub().y(145, 0.9, easeOutExpo), sub().opacity(1, 0.5))),
    chain(waitFor(0.95), sub().letterSpacing(8, 0.9, easeOutExpo)),
    chain(waitFor(1.45), cap().opacity(1, 0.6)),
  );

  // ---- 2.05 -> 4.95
  yield* all(
    chain(waitFor(0.27), all(sceneA().opacity(0, 0.4), sceneA().scale(1.06, 0.4))),
    chain(waitFor(0.31), wipe().x(60, 0.34, easeInOutCubic)),
    chain(waitFor(0.61), sceneB().opacity(1, 0.02)),
    chain(waitFor(0.65), wipe().x(1320, 0.34, easeInOutCubic)),
    chain(waitFor(0.90), all(w3().y(-170, 0.75, easeOutExpo), w3().opacity(1, 0.5))),
    chain(waitFor(1.07), all(w4().x(0, 0.75, easeOutExpo), w4().opacity(1, 0.5))),
    chain(waitFor(0.97), cs[0]().opacity(1, 0.4)),
    chain(waitFor(1.05), cs[1]().opacity(1, 0.4)),
    chain(waitFor(1.13), cs[2]().opacity(1, 0.4)),
    chain(waitFor(1.21), cs[3]().opacity(1, 0.4)),
    chain(waitFor(0.88), glow().fill('#7a3a20', 1.0)),
    chain(waitFor(1.60), cap2().opacity(1, 0.5)),
    chain(waitFor(1.70), w3().scale(1.05, 1.2)),
  );
  yield* waitFor(0.05);
});
