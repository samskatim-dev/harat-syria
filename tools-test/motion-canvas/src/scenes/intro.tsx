import {Circle, Rect, Txt, makeScene2D} from '@motion-canvas/2d';
import {all, createRef, easeInOutCubic, easeOutBack, waitFor} from '@motion-canvas/core';

export default makeScene2D(function* (view) {
  const box = createRef<Rect>();
  const circle = createRef<Circle>();
  const title = createRef<Txt>();

  view.fill('#0b1220');
  view.add(
    <Txt
      ref={title}
      text={'أهلاً من Motion Canvas'}
      fontFamily={'Amiri'}
      fontSize={104}
      fill={'#ffffff'}
      y={-560}
      opacity={0}
    />,
  );
  view.add(<Rect ref={box} width={420} height={420} radius={70} fill={'#0ea5e9'} y={60} />);
  view.add(<Circle ref={circle} size={150} fill={'#f59e0b'} y={480} />);

  yield* all(
    title().opacity(1, 0.8),
    box().rotation(360, 3, easeInOutCubic),
    circle().y(-360, 2.2, easeInOutCubic),
  );
  yield* box().scale(1.35, 0.8, easeOutBack).to(1, 0.7);
  yield* waitFor(0.5);
});
