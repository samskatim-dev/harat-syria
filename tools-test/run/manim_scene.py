from manim import *


class Intro(Scene):
    def construct(self):
        self.camera.background_color = "#0b1220"
        title = Text("أهلاً من Manim", font="Amiri", font_size=40, color=WHITE)
        title.to_edge(UP, buff=1.0)
        circle = Circle(radius=1.2, color=BLUE_C, fill_opacity=0.85, stroke_width=6)
        square = Square(side_length=1.8, color=YELLOW_C, fill_opacity=0.85, stroke_width=6)
        square.rotate(PI / 4)
        self.play(GrowFromCenter(circle), Write(title), run_time=1.4)
        self.play(Transform(circle, square), circle.animate.shift(DOWN * 1.5), run_time=2.1)
        self.play(FadeOut(title), circle.animate.scale(0.7), run_time=0.9)
        self.wait(0.6)
