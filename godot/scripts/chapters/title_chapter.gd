extends Chapter
## Title / main menu. A slow cinematic orbit over the night street; cartel pickups roll in
## from the dark while two silhouettes argue at the cordon. No player: the mouse is free.

const INK := Color(0.94, 0.91, 0.86)
const DIM := Color(0.66, 0.64, 0.6)

var orbit: float = 2.72
var orbit_speed: float = 0.035
var eye_height: float = 3.4
var radius: float = 12.0
var focus := Vector3(0, 1.3, -7.0)
var cam_pos := Vector3(-9.0, 3.4, 2.0)

var trucks: Array = []
var actors: Array = []

var menu_layer: Control
var start_button: Button
var hints_panel: Control
var title_group: Control
var _started: bool = false


func build_world() -> void:
	make_environment(
		Color(0.03, 0.05, 0.09), Color(0.11, 0.1, 0.12), Color(0.03, 0.03, 0.035),
		0.55, Color(0.2, 0.17, 0.14), 0.014,
		Color(0.45, 0.55, 0.78), 0.28, Vector3(-24.0, 140.0, 0.0))
	City.build(world)
	_build_set()
	Audio.music("tension", 2.5)
	Audio.ambience("wind", -20.0, 3.0)
	_build_menu()
	Game.capture_mouse(false)


func _build_set() -> void:
	# three negotiators at the cordon, plus the cartel boss watching from the dark
	var defs := [
		{"kind": "police", "pos": Vector3(-2.0, 0, -7.0), "yaw": PI + 0.1},
		{"kind": "swat", "pos": Vector3(0.1, 0, -6.2), "yaw": PI - 0.25},
		{"kind": "swat", "pos": Vector3(2.1, 0, -7.6), "yaw": PI + 0.3},
	]
	for d in defs:
		var c := Character.new()
		world.add_child(c)
		c.setup(d["kind"], true)
		c.position = d["pos"]
		c.rotation.y = d["yaw"]
		c.set_aim(false)
		actors.append(c)
	world.add_child(boss_placeholder())
	# body on the ground under a tarp (the "patron" the cartel lost)
	var body := Character.new()
	world.add_child(body)
	body.setup("cartel", false)
	body.position = Vector3(3.4, 0.02, -11.4)
	body.rotation = Vector3(PI * 0.46, 0.4, 0.18)
	body.kill()
	body.update_anim(2.0)


func boss_placeholder() -> Node3D:
	var g := Node3D.new()
	g.position = Vector3(0.8, 0, -13.2)
	var boss := Character.new()
	g.add_child(boss)
	boss.setup("cartel", true)
	boss.rotation.y = 0.35
	boss.set_aim(false)
	boss.anim["look_yaw"] = -0.3
	actors.append(boss)
	return g


func start_chapter_flow() -> void:
	# pickups crawling in from the far end with headlights on
	for i in 2:
		var truck_node := City.pickup(world, Vector3(-3.0 if i == 0 else 2.4, 0, -46.0 - float(i) * 11.0),
			Color(0.15, 0.16, 0.14) if i == 0 else Color(0.2, 0.15, 0.12))
		trucks.append({"node": truck_node, "speed": 2.4 if i == 0 else 2.0, "z": -46.0 - float(i) * 11.0, "stop": -22.0 - float(i) * 5.0})
	hud.visible = false
	call_deferred("_intro_fade")


func _intro_fade() -> void:
	fade_in_from_black(0.2, 1.6)


func _build_menu() -> void:
	menu_layer = Control.new()
	menu_layer.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	menu_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(menu_layer)

	title_group = Control.new()
	title_group.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	title_group.mouse_filter = Control.MOUSE_FILTER_IGNORE
	menu_layer.add_child(title_group)

	# left column
	var col := VBoxContainer.new()
	col.position = Vector2(78, 104)
	col.add_theme_constant_override("separation", 2)
	title_group.add_child(col)

	var kick := Game.make_label("ИНТЕРАКТИВНЫЙ ПРОЛОГ · МЕКСИКА · 2026", 13)
	kick.add_theme_color_override("font_color", AMBER)
	col.add_child(kick)

	var big := Game.make_label("ЧЕРЕПАХА", 96, true)
	col.add_child(big)

	var sub := Game.make_label("testudo  ·  операция «тихая граница»", 17)
	sub.add_theme_color_override("font_color", DIM)
	col.add_child(sub)

	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 16)
	col.add_child(gap)

	var rule := ColorRect.new()
	rule.color = Color(AMBER, 0.75)
	rule.custom_minimum_size = Vector2(620, 1)
	col.add_child(rule)

	var desc := Game.make_label(
		"Ночь. Улица. Митинг против картеля. Полиция Мехикали больше не справляется —\n" +
		"и в город въехала она: эскадрилья высылки. Твоя задача — удержать периметр.\n" +
		"Дальше всё пойдёт не по плану.", 15)
	desc.add_theme_color_override("font_color", Color(0.78, 0.75, 0.7))
	col.add_child(desc)

	var gap2 := Control.new()
	gap2.custom_minimum_size = Vector2(0, 14)
	col.add_child(gap2)

	# chapter list
	var rows := [
		["01", "ПЕРИМЕТР", "Улица, митинг, засада картеля"],
		["02", "ЧЕРЕПАХА", "Testudo против миномётов"],
		["03", "ВЕРТОЛЁТ", "Без дверей над морем"],
	]
	for row in rows:
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 12)
		col.add_child(h)
		var num := Game.make_label(row[0], 14, true)
		num.add_theme_color_override("font_color", AMBER)
		num.custom_minimum_size = Vector2(28, 0)
		h.add_child(num)
		var name_l := Game.make_label(row[1], 15, true)
		name_l.custom_minimum_size = Vector2(150, 0)
		h.add_child(name_l)
		var d := Game.make_label(row[2], 14)
		d.add_theme_color_override("font_color", DIM)
		h.add_child(d)

	var gap3 := Control.new()
	gap3.custom_minimum_size = Vector2(0, 22)
	col.add_child(gap3)

	# buttons
	var actions := HBoxContainer.new()
	actions.add_theme_constant_override("separation", 10)
	col.add_child(actions)

	start_button = _title_button("НАЧАТЬ ОПЕРАЦИЮ", true)
	start_button.pressed.connect(_on_start)
	actions.add_child(start_button)

	var hints_btn := _title_button("УПРАВЛЕНИЕ", false)
	hints_btn.pressed.connect(_toggle_hints)
	actions.add_child(hints_btn)

	var skip := _title_button("К ГЛАВЕ 2", false)
	skip.pressed.connect(func() -> void:
		Audio.play("ui", -8.0, 0.9)
		Game.start_chapter("testudo")
	)
	actions.add_child(skip)

	# footer strip
	var foot := Game.make_label("МЕХИКАЛИ · 23:47 · ОПЕРАТИВНЫЙ СЕКТОР 7", 12)
	foot.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	foot.offset_left = 78
	foot.offset_top = -54
	foot.add_theme_color_override("font_color", Color(0.55, 0.53, 0.5))
	title_group.add_child(foot)

	var tag := Game.make_label("Шум. Пыль. Ночь.\nБез прицела на экране.", 13)
	tag.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	tag.offset_left = -330
	tag.offset_right = -70
	tag.offset_top = -92
	tag.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	tag.add_theme_color_override("font_color", Color(0.5, 0.48, 0.45))
	title_group.add_child(tag)

	# vignette frame so the 3D pan sits behind text cleanly
	var vign := ColorRect.new()
	vign.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	vign.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var shader: Shader = load("res://shaders/vignette.gdshader")
	var mat := ShaderMaterial.new()
	mat.shader = shader
	vign.material = mat
	menu_layer.add_child(vign)
	menu_layer.move_child(vign, 0)

	_build_hints()


func _title_button(text: String, primary: bool) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(230 if primary else 170, 46)
	b.add_theme_font_size_override("font_size", 15)
	var f := Game.display_font()
	if f != null:
		b.add_theme_font_override("font", f)
	var normal := StyleBoxFlat.new()
	normal.content_margin_top = 8
	normal.content_margin_bottom = 8
	var hover := StyleBoxFlat.new()
	hover.content_margin_top = 8
	hover.content_margin_bottom = 8
	if primary:
		normal.bg_color = Color(1.0, 0.45, 0.16, 1.0)
		hover.bg_color = Color(1.0, 0.58, 0.3, 1.0)
		b.add_theme_color_override("font_color", Color(0.09, 0.06, 0.04))
		b.add_theme_color_override("font_hover_color", Color(0.09, 0.06, 0.04))
	else:
		normal.bg_color = Color(0.06, 0.07, 0.08, 0.85)
		normal.border_color = Color(0.3, 0.3, 0.31)
		normal.border_width_bottom = 1
		hover.bg_color = Color(0.12, 0.13, 0.14, 0.95)
		hover.border_color = AMBER
		b.add_theme_color_override("font_color", Color(0.82, 0.8, 0.76))
		b.add_theme_color_override("font_hover_color", AMBER)
	b.add_theme_stylebox_override("normal", normal)
	b.add_theme_stylebox_override("hover", hover)
	b.add_theme_stylebox_override("pressed", hover)
	return b


func _build_hints() -> void:
	hints_panel = PanelContainer.new()
	hints_panel.visible = false
	hints_panel.set_anchors_preset(Control.PRESET_CENTER)
	hints_panel.offset_left = -300
	hints_panel.offset_right = 300
	hints_panel.offset_top = -220
	hints_panel.offset_bottom = 220
	hints_panel.mouse_filter = Control.MOUSE_FILTER_STOP
	var st := StyleBoxFlat.new()
	st.bg_color = Color(0.03, 0.04, 0.05, 0.96)
	st.border_color = Color(AMBER, 0.7)
	st.border_width_left = 3
	st.content_margin_left = 26
	st.content_margin_right = 26
	st.content_margin_top = 20
	st.content_margin_bottom = 20
	hints_panel.add_theme_stylebox_override("panel", st)
	menu_layer.add_child(hints_panel)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 7)
	hints_panel.add_child(v)

	var t := Game.make_label("УПРАВЛЕНИЕ", 22, true)
	t.add_theme_color_override("font_color", AMBER)
	v.add_child(t)

	var lines := [
		["W A S D", "движение"],
		["Shift", "бег"],
		["Ctrl / C", "присесть"],
		["ПКМ", "прицел (камера 1:1 со стволом)"],
		["ЛКМ", "огонь"],
		["R", "перезарядка"],
		["F / E", "взаимодействие, ремень"],
		["A / D", "удержаться в кабине вертолёта"],
		["Пробел", "дальше в диалоге"],
		["Esc", "пауза"],
	]
	for pair in lines:
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 14)
		v.add_child(h)
		var k := Game.make_label(pair[0], 14, true)
		k.custom_minimum_size = Vector2(96, 0)
		k.add_theme_color_override("font_color", Color(0.95, 0.86, 0.7))
		h.add_child(k)
		var d := Game.make_label(pair[1], 14)
		d.add_theme_color_override("font_color", Color(0.76, 0.74, 0.7))
		h.add_child(d)

	var note := Game.make_label("В бою нет прицела на экране: точка — только в коллиматоре при ПКМ.", 12)
	note.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	note.custom_minimum_size = Vector2(520, 0)
	note.add_theme_color_override("font_color", DIM)
	v.add_child(note)

	var close := _title_button("ЗАКРЫТЬ", false)
	close.custom_minimum_size = Vector2(200, 40)
	close.pressed.connect(_toggle_hints)
	v.add_child(close)


func _toggle_hints() -> void:
	Audio.play("ui", -10.0, 1.0)
	hints_panel.visible = not hints_panel.visible
	title_group.visible = not hints_panel.visible


func _on_start() -> void:
	if _started:
		return
	_started = true
	Audio.play("ui", -6.0, 0.9)
	start_button.disabled = true
	Audio.music("street", 1.4)
	await get_tree().create_timer(0.25).timeout
	Audio.stop_ambience(0.8)
	await Game.fade_out(0.8)
	Game.start_chapter("street")
	# the title chapter is gone now; the new chapter fades itself in from black


# --------------------------------------------------------------------------- frame
func tick(dt: float) -> void:
	orbit += orbit_speed * dt
	cam_pos = Vector3(
		focus.x + sin(orbit) * radius,
		eye_height + sin(time * 0.21) * 0.18,
		focus.z + cos(orbit) * radius)
	camera.position = cam_pos
	camera.look_at(focus)
	camera.fov = 46.0

	for truck in trucks:
		var node: Node3D = truck["node"]
		if node == null:
			continue
		var z: float = truck["z"]
		if z < truck["stop"]:
			z = minf(truck["stop"], z + truck["speed"] * dt)
			truck["z"] = z
			node.position.z = z
			node.position.y = sin(time * 9.0) * 0.012
	for a in actors:
		var c := a as Character
		if c != null:
			c.update_anim(dt)
			c.anim["aim"] = false
	# marker flicker on the cordon so the eye has a focal point
	var lamp := world.get_node_or_null("TitleGlow")
	if lamp == null:
		lamp = City.mission_marker(world, Vector3(0.4, 0, -4.0))
		lamp.name = "TitleGlow"
	if lamp != null:
		var light := lamp.get_meta("light") as OmniLight3D
		if light != null:
			light.light_energy = 1.1 + sin(time * 2.2) * 0.5


func mouse_motion(rel: Vector2) -> void:
	# Title never captures the mouse; small parallax only.
	orbit += rel.x * 0.0004
