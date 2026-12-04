shader_type canvas_item;
// Menu vignette: darkens the frame edges and the left third so the title text stays readable.

void fragment() {
	vec2 uv = UV - vec2(0.5);
	float d = length(uv * vec2(1.25, 1.0));
	float a = smoothstep(0.42, 0.95, d);
	vec3 tint = vec3(0.01, 0.012, 0.018);
	COLOR = vec4(tint, a * 0.85 + (1.0 - UV.x) * 0.22);
}
