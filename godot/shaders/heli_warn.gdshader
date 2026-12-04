shader_type canvas_item;
// Red danger vignette for the helicopter chapter. `strength` 0..1 drives the edges.

uniform float strength : hint_range(0.0, 1.0) = 0.0;
uniform vec4 tint : source_color = vec4(1.0, 0.24, 0.08, 1.0);

void fragment() {
	vec2 uv = UV - vec2(0.5);
	float d = length(uv * vec2(1.1, 1.3));
	float edge = smoothstep(0.28, 0.78, d);
	float flicker = 0.85 + 0.15 * sin(TIME * 7.0);
	COLOR = vec4(tint.rgb, edge * strength * 1.35 * flicker);
}
