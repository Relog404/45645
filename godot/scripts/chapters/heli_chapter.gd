extends Chapter
## CHAPTER 3 — ОТХОД. Night flight over the Gulf of California. A missile takes the tail:
## the cabin goes dark, the door is ripped off and the bird banks hard. Tap A/D to stay in
## the seat, then mash F until the belt clicks.

const SWING_WINDOW_MIN := 0.25
const SWING_WINDOW_MAX := 0.80
const BELT_PER_TAP := 0.075
const BELT_DECAY := 0.06

var phase: String = "intro"
var rig: Node3D
var rotor: Node3D
var door_mesh: Node3D
var belt_grp: Node3D
var belt_glow: OmniLight3D
var red_light: OmniLight3D
var pilot: Character
var friend: Character
var sea: Node3D
var wind_streaks: Array = []

var bank: float = 0.0
var bank_dir: float = -1.0
var swing_t: float = 0.0
var swing_dur: float = 2.2
var needle: float = 0.0
var lean_progress: float = 0.0
var belt: float = 0.0
var shake: float = 0.0
var doors_off: bool = false
var phase_t: float = 0.0
var missile_done: bool = false
var taps: int = 0
var misses: int = 0

# custom UI
var meter_box: Control
var meter_fill: ColorRect
var meter_label: Label
var belt_box: Control
var belt_fill: ColorRect
var belt_pct: Label
var needle_box: Control
var needle_pivot: Control
var warn_rect: ColorRect
var sub_small: Label
var sub_text: Label
var sub_timer: float = 0.0
var stamp: Label


func build_world() -> void:
	make_environment(
		Color(0.02, 0.04, 0.07), Color(0.06, 0.09, 0.14), Color(0.02, 0.03, 0.05),
		0.35, Color(0.05, 0.07, 0.1), 0.004,
		Color(0.5, 0.62, 0.85), 0.45, Vector3(-18.0, 200.0, 0.0))
	# the sea: one huge plane, a little wave texture, plus a horizon band
	var water := Mats.surface("sea.png", 220.0, Color(0.3, 0.38, 0.46))
	water.roughness = 0.22
	water.metallic = 0.55
	sea = Build.plane(world, Vector2(4000, 4000), Vector3(0, -40, 0), water)
	sea.name = "Sea"
	var moon := Mats.emissive(Color(0.9, 0.94, 1.0), 2.2)
	var moon_disc := Build.sphere(world, 26.0, Vector3(-260, 130, -520), moon, 12)
	moon_disc.name = "Moon"
	_build_cabin()

	# camera sits in the right rear seat looking forward
	camera.fov = 70.0
	camera.position = Vector3(0.42, 0.19, 0.5)
	camera.rotation = Vector3(-0.02, 0.12, 0.0)
	rig.add_child(camera)
	camera.current = true

	mission_title = "ГЛАВА 3 · ОТХОД"
	_build_ui()
	Game.capture_mouse(false)
	hud.visible = false


func _build_cabin() -> void:
	rig = Node3D.new()
	world.add_child(rig)

	var paint := Mats.surface("metal.png", 2.0, Color(0.2, 0.25, 0.29))
	paint.metallic = 0.3
	paint.roughness = 0.6
	var dark := Mats.surface("metal.png", 2.0, Color(0.12, 0.14, 0.16))
	dark.metallic = 0.2
	dark.roughness = 0.8
	var seat_m := Mats.surface("tiles.png", 2.0, Color(0.18, 0.17, 0.14))
	var steel := Mats.metal("metal.png", 2.0, Color(0.49, 0.52, 0.56))
	var glass := Mats.surface("metal.png", 1.0, Color(0.05, 0.09, 0.12))
	glass.metallic = 0.85
	glass.roughness = 0.08
	glass.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	glass.albedo_color = Color(0.5, 0.65, 0.7, 0.28)
	var trim := Mats.surface("metal.png", 2.0, Color(0.13, 0.15, 0.17))

	var w := 2.4
	var hw := w * 0.5

	Build.box(rig, Vector3(w, 0.07, 3.3), Vector3(0, -0.55, -0.3), dark)
	for i in 5:
		Build.box(rig, Vector3(w - 0.15, 0.02, 0.05), Vector3(0, -0.51, -1.62 + float(i) * 0.66), trim)
	Build.box(rig, Vector3(w, 0.07, 3.3), Vector3(0, 0.94, -0.3), paint)
	Build.box(rig, Vector3(0.08, 1.5, 3.3), Vector3(-hw, 0.2, -0.3), paint)
	Build.box(rig, Vector3(w, 1.5, 0.08), Vector3(0, 0.2, 1.35), dark)
	# cockpit frame
	Build.box(rig, Vector3(w, 0.22, 0.09), Vector3(0, 0.82, -1.86), paint)
	Build.box(rig, Vector3(w, 0.3, 0.09), Vector3(0, -0.36, -1.86), paint)
	Build.box(rig, Vector3(0.1, 1.2, 0.1), Vector3(-hw, 0.2, -1.86), paint)
	Build.box(rig, Vector3(0.1, 1.2, 0.1), Vector3(hw, 0.2, -1.86), paint)
	Build.box(rig, Vector3(0.06, 1.0, 0.06), Vector3(-0.06, 0.2, -1.87), paint)
	# windshield glass
	Build.box(rig, Vector3(w - 0.2, 1.05, 0.02), Vector3(0, 0.23, -1.88), glass)
	# left windows
	var win1 := Build.box(rig, Vector3(0.02, 0.42, 0.62), Vector3(-hw + 0.05, 0.22, -0.85), glass)
	win1.name = "WindowL1"
	var win2 := Build.box(rig, Vector3(0.02, 0.42, 0.62), Vector3(-hw + 0.05, 0.22, 0.5), glass)
	win2.name = "WindowL2"
	# door frame on +X with a big opening
	Build.box(rig, Vector3(0.12, 0.14, 1.75), Vector3(hw, 0.8, -0.4), paint)
	Build.box(rig, Vector3(0.12, 0.11, 1.75), Vector3(hw, -0.4, -0.4), paint)
	Build.box(rig, Vector3(0.1, 1.25, 0.1), Vector3(hw, 0.2, -1.28), paint)
	Build.box(rig, Vector3(0.1, 1.25, 0.1), Vector3(hw, 0.2, 0.48), paint)
	door_mesh = Build.box(rig, Vector3(0.06, 1.12, 1.7), Vector3(hw + 0.07, 0.19, -0.4), paint)
	door_mesh.name = "Door"
	var dwin := Build.box(door_mesh, Vector3(0.02, 0.34, 0.6), Vector3(0.04, 0.1, -0.3), glass)
	dwin.name = "DoorWindow"

	# dashboard with lamps
	Build.box(rig, Vector3(w - 0.3, 0.24, 0.44), Vector3(0, 0.01, -1.6), dark)
	var lamp_cols := [Color(0.4, 1.0, 0.5), Color(1.0, 0.66, 0.2), Color(0.25, 0.6, 1.0),
		Color(1.0, 0.25, 0.2), Color(0.4, 1.0, 0.5), Color(0.25, 0.6, 1.0)]
	for i in 6:
		Build.box(rig, Vector3(0.08, 0.03, 0.012), Vector3(-0.66 + float(i) * 0.26, 0.14, -1.37),
			Mats.emissive(lamp_cols[i], 3.0))
	var dash := Build.light(rig, 0, Color(0.62, 0.77, 1.0), 1.5, 2.4)
	dash.position = Vector3(0, 0.12, -1.3)

	# seats
	_make_seat(Vector3(-0.78, 0, -0.5), seat_m, steel)
	_make_seat(Vector3(-0.62, 0, -1.2), seat_m, steel)

	# crew: pilot forward-left, squadmate beside the player
	pilot = Character.new()
	rig.add_child(pilot)
	pilot.setup("pilot", false)
	pilot.position = Vector3(-0.56, -0.42, -1.3)
	pilot.rotation.y = PI
	pilot.scale = Vector3.ONE * 0.8
	pilot.anim["sitting"] = true
	pilot.anim["aim"] = true
	pilot.anim["aim_pitch"] = -0.3

	friend = Character.new()
	rig.add_child(friend)
	friend.setup("friend", false)
	friend.position = Vector3(-0.72, -0.42, -0.62)
	friend.rotation.y = PI * 0.92
	friend.scale = Vector3.ONE * 0.78
	friend.anim["sitting"] = true
	friend.anim["crouch_target"] = 1.0
	friend.anim["crouch"] = 1.0
	friend.anim["look_yaw"] = -0.2

	# the loose belt hanging off the seat frame, lower right of frame
	belt_grp = Node3D.new()
	rig.add_child(belt_grp)
	var belt_mat := Mats.surface("tiles.png", 2.0, Color(0.4, 0.39, 0.34))
	Build.box(belt_grp, Vector3(0.075, 0.52, 0.018), Vector3(0, -0.2, 0), belt_mat)
	var buckle := Build.box(belt_grp, Vector3(0.14, 0.1, 0.05), Vector3(0.02, 0.04, 0.01),
		Mats.metal("metal.png", 1.0, Color(0.79, 0.61, 0.32)))
	buckle.name = "Buckle"
	belt_grp.position = Vector3(0.5, -0.16, -0.62)
	belt_grp.rotation = Vector3(0.62, -0.55, 0.7)
	belt_grp.scale = Vector3.ONE * 0.66
	belt_glow = Build.light(rig, 0, Color(1.0, 0.85, 0.62), 0.7, 1.1) as OmniLight3D
	belt_glow.position = Vector3(0.5, 0.0, -0.42)

	# knees in the bottom of the frame
	var knee_m := Mats.surface("tiles.png", 2.0, Color(0.17, 0.2, 0.16))
	Build.box(rig, Vector3(0.24, 0.2, 0.4), Vector3(0.32, -0.46, 0.28), knee_m)
	Build.box(rig, Vector3(0.24, 0.2, 0.4), Vector3(0.06, -0.46, 0.28), knee_m)

	# cabin lighting
	red_light = Build.light(rig, 0, Color(1.0, 0.17, 0.06), 1.6, 3.2) as OmniLight3D
	red_light.position = Vector3(0.15, 0.72, 0.95)
	var fill := Build.light(rig, 0, Color(0.72, 0.83, 1.0), 1.7, 7.0)
	fill.position = Vector3(-0.2, 0.66, 0.5)
	var seat_glow := Build.light(rig, 0, Color(1.0, 0.85, 0.69), 1.6, 2.8)
	seat_glow.position = Vector3(-0.5, 0.5, -0.45)
	var floor_glow := Build.light(rig, 0, Color(0.56, 0.69, 0.85), 2.0, 3.0)
	floor_glow.position = Vector3(0.1, -0.1, 0.2)
	var cock_glow := Build.light(rig, 1, Color(0.54, 0.66, 1.0), 5.0, 5.5)
	cock_glow.position = Vector3(0, 0.6, -1.6)
	(cock_glow as SpotLight3D).rotation.x = -PI * 0.5
	var ceil_lamp := Build.light(rig, 0, Color(0.62, 0.7, 0.82), 0.85, 3.0)
	ceil_lamp.position = Vector3(0, 0.86, -0.5)

	# exterior shell hints seen through the opening
	var shell := Mats.surface("metal.png", 2.0, Color(0.18, 0.24, 0.29))
	shell.metallic = 0.45
	Build.box(rig, Vector3(w + 0.25, 0.1, 3.5), Vector3(0, 1.02, -0.3), shell)
	Build.box(rig, Vector3(w + 0.2, 0.1, 3.5), Vector3(0, -0.63, -0.3), shell)
	for sx in [-hw - 0.12, hw + 0.12]:
		var skid := Build.cyl(rig, 0.05, 0.05, 3.2, Vector3(sx, -1.0, -0.4), steel, 8)
		skid.rotation.x = PI * 0.5
	var tail := Build.cyl(rig, 0.16, 0.36, 3.2, Vector3(0, 0.25, 3.0), shell, 8)
	tail.rotation.x = PI * 0.5

	rotor = Node3D.new()
	rotor.position = Vector3(0, 1.85, -0.4)
	rig.add_child(rotor)
	for i in 2:
		var blade := Build.box(rotor, Vector3(0.26, 0.04, 7.0), Vector3.ZERO,
			Mats.surface("metal.png", 1.0, Color(0.05, 0.06, 0.07)))
		blade.rotation.y = float(i) * PI * 0.5
	var blur := Sprite3D.new()
	blur.texture = Mats.tex("smoke.png")
	blur.pixel_size = 0.02
	blur.shaded = false
	blur.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	blur.modulate = Color(0.75, 0.82, 0.92, 0.14)
	blur.position = Vector3(0, 0.05, 0)
	blur.scale = Vector3(3.6, 3.6, 1.0)
	rotor.add_child(blur)

	rotor.rotation.y = 0.4


func _make_seat(pos: Vector3, seat_m: Material, steel: Material) -> void:
	var g := Node3D.new()
	rig.add_child(g)
	g.position = pos
	Build.box(g, Vector3(0.58, 0.12, 0.56), Vector3(0, -0.32, 0), seat_m)
	var back := Build.box(g, Vector3(0.58, 0.74, 0.12), Vector3(0, 0.04, 0.28), seat_m)
	back.rotation.x = 0.15
	Build.box(g, Vector3(0.34, 0.18, 0.12), Vector3(0, 0.46, 0.32), seat_m)
	var bar := Build.cyl(g, 0.019, 0.019, 0.52, Vector3(0, 0.58, 0.32), steel, 6)
	bar.rotation.z = PI * 0.5
	var strap_m := Mats.surface("tiles.png", 1.0, Color(0.42, 0.4, 0.35))
	for sx in [-0.17, 0.17]:
		var strap := Build.box(g, Vector3(0.045, 0.6, 0.012), Vector3(sx, 0.2, 0.18), strap_m)
		strap.rotation.z = -0.1 if sx > 0 else 0.1


func _build_ui() -> void:
	# warning vignette (radial dark red), animated by hand
	warn_rect = ColorRect.new()
	warn_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	warn_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var shader: Shader = load("res://shaders/heli_warn.gdshader")
	if shader != null:
		var mat := ShaderMaterial.new()
		mat.shader = shader
		warn_rect.material = mat
	add_child(warn_rect)

	# subtitles, cinematic bottom-center
	sub_small = Game.make_label("", 12)
	sub_small.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	sub_small.offset_left = -520
	sub_small.offset_right = 520
	sub_small.offset_top = -190
	sub_small.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub_small.add_theme_color_override("font_color", Color(1.0, 0.71, 0.35))
	sub_small.modulate.a = 0.0
	add_child(sub_small)

	sub_text = Game.make_label("", 22)
	sub_text.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	sub_text.offset_left = -560
	sub_text.offset_right = 560
	sub_text.offset_top = -160
	sub_text.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	sub_text.modulate.a = 0.0
	add_child(sub_text)

	# lean meter (top-center)
	meter_box = Control.new()
	meter_box.set_anchors_preset(Control.PRESET_CENTER_TOP)
	meter_box.offset_left = -260
	meter_box.offset_right = 260
	meter_box.offset_top = 40
	meter_box.visible = false
	add_child(meter_box)
	var mbg := ColorRect.new()
	mbg.color = Color(0.03, 0.04, 0.05, 0.8)
	mbg.position = Vector2(0, 26)
	mbg.size = Vector2(520, 12)
	meter_box.add_child(mbg)
	meter_fill = ColorRect.new()
	meter_fill.color = Color(1.0, 0.6, 0.22)
	meter_fill.position = Vector2(0, 26)
	meter_fill.size = Vector2(0, 12)
	meter_box.add_child(meter_fill)
	meter_label = Game.make_label("УДЕРЖАТЬСЯ В КАБИНЕ", 14, true)
	meter_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	meter_label.custom_minimum_size = Vector2(520, 0)
	meter_box.add_child(meter_label)
	var msub := Game.make_label("A — когда кренит влево · D — когда вправо", 12)
	msub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	msub.custom_minimum_size = Vector2(520, 0)
	msub.position = Vector2(0, 48)
	msub.add_theme_color_override("font_color", Color(0.72, 0.7, 0.65))
	meter_box.add_child(msub)

	# bank needle: a pivot with a bar, rotated around the top
	needle_box = Control.new()
	needle_box.set_anchors_preset(Control.PRESET_CENTER)
	needle_box.offset_left = -90
	needle_box.offset_right = 90
	needle_box.offset_top = -160
	needle_box.offset_bottom = -60
	needle_box.visible = false
	add_child(needle_box)
	var arc := ColorRect.new()
	arc.color = Color(1.0, 1.0, 1.0, 0.12)
	arc.position = Vector2(0, 90)
	arc.size = Vector2(180, 2)
	needle_box.add_child(arc)
	needle_pivot = Control.new()
	needle_pivot.position = Vector2(90, 90)
	needle_box.add_child(needle_pivot)
	var needle_bar := ColorRect.new()
	needle_bar.color = Color(1.0, 0.72, 0.36)
	needle_bar.position = Vector2(-2, -76)
	needle_bar.size = Vector2(4, 76)
	needle_pivot.add_child(needle_bar)
	var hub := ColorRect.new()
	hub.color = Color(1.0, 0.9, 0.75)
	hub.position = Vector2(-3, -3)
	hub.size = Vector2(6, 6)
	needle_pivot.add_child(hub)

	# belt meter (bottom-center, appears in the buckle phase)
	belt_box = Control.new()
	belt_box.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	belt_box.offset_left = -240
	belt_box.offset_right = 240
	belt_box.offset_top = -280
	belt_box.offset_bottom = -120
	belt_box.visible = false
	add_child(belt_box)
	var bl := Game.make_label("НАЙТИ И ЗАСТЕГНУТЬ РЕМЕНЬ", 14, true)
	bl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bl.custom_minimum_size = Vector2(480, 0)
	belt_box.add_child(bl)
	var bbg := ColorRect.new()
	bbg.color = Color(0.05, 0.05, 0.06, 0.85)
	bbg.position = Vector2(0, 30)
	bbg.size = Vector2(480, 16)
	belt_box.add_child(bbg)
	belt_fill = ColorRect.new()
	belt_fill.color = Color(0.95, 0.78, 0.36)
	belt_fill.position = Vector2(0, 30)
	belt_fill.size = Vector2(0, 16)
	belt_box.add_child(belt_fill)
	belt_pct = Game.make_label("0%", 30, true)
	belt_pct.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	belt_pct.custom_minimum_size = Vector2(480, 0)
	belt_pct.position = Vector2(0, 54)
	belt_box.add_child(belt_pct)
	var bsub := Game.make_label("Жми F так быстро, как можешь", 13)
	bsub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bsub.custom_minimum_size = Vector2(480, 0)
	bsub.position = Vector2(0, 100)
	bsub.add_theme_color_override("font_color", Color(0.78, 0.76, 0.7))
	belt_box.add_child(bsub)

	stamp = Game.make_label("ТЫ ВЫЖИЛ", 46, true)
	stamp.set_anchors_preset(Control.PRESET_CENTER)
	stamp.offset_left = -260
	stamp.offset_right = 260
	stamp.offset_top = -40
	stamp.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	stamp.modulate.a = 0.0
	add_child(stamp)

	_set_warn(0.0)


func _set_warn(strength: float) -> void:
	if warn_rect.material is ShaderMaterial:
		(warn_rect.material as ShaderMaterial).set_shader_parameter("strength", strength)


# --------------------------------------------------------------------------- flow
func start_chapter_flow() -> void:
	Audio.music("panic", 1.6)
	Audio.rotor_intensity(0.55)
	Audio.ambience("wind", -16.0, 1.5)
	fade_in_from_black(0.3, 1.8)
	phase = "intro"
	phase_t = 0.0
	Cards.letterbox(self, true)
	_show_sub("БОРТ 2 · НАД КАЛИФОРНИЙСКИМ ЗАЛИВОМ", "Ремень! Где ремень?!", 3.0)
	await get_tree().create_timer(2.6).timeout
	_show_sub("ДРУГ · СЕРЖАНТ «ГУС»", "Держись, мы почти дома. Внизу только море.", 3.6)
	await get_tree().create_timer(4.0).timeout
	_show_sub("ПИЛОТ", "Борт 2 — на радаре чужой след! Уходим влево!", 2.6)
	await get_tree().create_timer(3.2).timeout
	_missile()


func _missile() -> void:
	if phase != "intro" or missile_done:
		return
	missile_done = true
	phase = "impact"
	phase_t = 0.0
	Audio.play("missile", 0.0, 1.0)
	Audio.play("explosion", 0.0, 0.9)
	Audio.play("explosion", -4.0, 1.2)
	fx.explosion(Vector3(0.4, 0.1, 0.9), 0.7)
	shake = 1.8
	Game.flash(Color(1.0, 0.96, 0.9, 1.0), 0.04, 0.7)
	belt_box.visible = false
	Cards.letterbox(self, false)
	_set_warn(0.5)
	_show_sub("ДВИГАТЕЛЬ", "ПОТЕРЯ ТЯГИ · АВАРИЙНЫЙ РЕЖИМ", 1.6)
	await get_tree().create_timer(0.5).timeout
	_blow_doors()
	await get_tree().create_timer(2.0).timeout
	_begin_lean()


func _blow_doors() -> void:
	doors_off = true
	if door_mesh != null and is_instance_valid(door_mesh):
		var flying := door_mesh
		flying.reparent(world, true)
		var tw := create_tween()
		tw.tween_property(flying, "global_position", flying.global_position + Vector3(-6.0, -18.0, 2.0), 2.4)
		tw.parallel().tween_property(flying, "rotation", flying.rotation + Vector3(1.4, 0.6, 1.1), 2.4)
		tw.tween_callback(flying.queue_free)
	red_light.light_energy = 6.0
	_show_sub("", "Дверь! Двери сорвало!", 1.8)
	Audio.play("explosion", -6.0, 0.6)


func _begin_lean() -> void:
	phase = "lean"
	phase_t = 0.0
	lean_progress = 0.0
	bank_dir = -1.0
	swing_t = 0.0
	swing_dur = 2.2
	meter_box.visible = true
	needle_box.visible = true
	_show_sub("", "Ремень сзади! Не могу достать!", 2.0)
	Audio.play("whistle", -10.0, 0.8)


func _begin_buckle() -> void:
	if phase == "buckle":
		return
	phase = "buckle"
	phase_t = 0.0
	belt = 0.0
	meter_box.visible = false
	needle_box.visible = false
	belt_box.visible = true
	belt_fill.size = Vector2(0, 16)
	belt_pct.text = "0%"
	_show_sub("", "Есть! Ремень! Застёгиваю!", 1.8)
	Audio.play("ui", -8.0, 1.2)


func _finish() -> void:
	if phase == "done":
		return
	phase = "done"
	belt_box.visible = false
	meter_box.visible = false
	needle_box.visible = false
	_show_sub("", "ЩЁЛК. Застёгнут.", 1.6)
	Audio.play("buckle", -2.0, 1.0)
	_set_warn(0.12)
	Cards.letterbox(self, true)
	stamp.modulate.a = 1.0
	Audio.music("", 1.4)
	await get_tree().create_timer(2.6).timeout
	await Game.fade_out(1.6)
	Game.start_chapter("usa")


func _show_sub(small: String, text: String, seconds: float) -> void:
	sub_small.text = small.to_upper()
	sub_text.text = text
	sub_small.modulate.a = 1.0 if small != "" else 0.0
	sub_text.modulate.a = 1.0
	sub_timer = seconds


func _tap(action: String) -> void:
	if phase == "lean":
		var matches: bool = (action == "tilt_left" and bank_dir < 0.0) or (action == "tilt_right" and bank_dir > 0.0)
		var pos: float = swing_t / swing_dur
		var in_window: bool = pos > SWING_WINDOW_MIN and pos < SWING_WINDOW_MAX
		if matches:
			lean_progress = minf(1.0, lean_progress + (0.11 if in_window else 0.05))
			taps += 1
			Audio.play("ui", -12.0, 1.5)
		else:
			lean_progress = maxf(0.0, lean_progress - 0.035)
			misses += 1
			shake = maxf(shake, 0.35)
			Audio.play("ui", -14.0, 0.5)
		if lean_progress >= 0.995:
			_begin_buckle()
	elif phase == "buckle":
		if action == "interact":
			belt = minf(1.0, belt + BELT_PER_TAP)
			Audio.play("ui", -20.0, randf_range(1.8, 2.4))
			if belt >= 1.0:
				_finish()


func _unhandled_input(event: InputEvent) -> void:
	super._unhandled_input(event)
	if phase == "done" or finished or paused:
		return
	if event.is_action_pressed("tilt_left"):
		_tap("tilt_left")
	elif event.is_action_pressed("tilt_right"):
		_tap("tilt_right")
	elif event.is_action_pressed("interact"):
		_tap("interact")


# --------------------------------------------------------------------------- frame
func tick(dt: float) -> void:
	if rig == null:
		return
	phase_t += dt
	shake = maxf(0.0, shake - dt * 2.2)
	if sub_timer > 0.0:
		sub_timer -= dt
		if sub_timer <= 0.0:
			sub_small.modulate.a = 0.0
			sub_text.modulate.a = 0.0

	if rotor != null:
		rotor.rotation.y += dt * 26.0
	if pilot != null:
		pilot.update_anim(dt)
	if friend != null:
		friend.update_anim(dt)

	# helicopter motion: bob + drift
	rig.position.y = sin(time * 0.8) * 0.08
	rig.rotation.x = sin(time * 0.6) * 0.012
	if phase == "intro" or phase == "impact" or phase == "done":
		rig.rotation.z = sin(time * 0.35) * 0.02
	camera.rotation.z = sin(time * 47.0) * 0.002 + shake * 0.02 * sin(time * 90.0)
	camera.rotation.x = -0.02 + sin(time * 0.5) * 0.01 + shake * 0.03 * sin(time * 71.0)

	red_light.light_energy = 2.0 + absf(sin(time * (9.0 if doors_off else 3.0))) * 4.0

	# the sea drifts under us so the flight reads as forward motion
	if sea != null:
		sea.position.z = fmod(time * 22.0, 220.0)
	# wind streaks: cheap sprites flying past the open door
	_update_wind(dt)

	if phase == "lean":
		swing_t += dt
		if swing_t > swing_dur:
			swing_t = 0.0
			bank_dir *= -1.0
			if bank_dir == 0.0:
				bank_dir = -1.0
			swing_dur = randf_range(1.9, 2.6)
			lean_progress = maxf(0.0, lean_progress - 0.03)
			Audio.play("whistle", -14.0, 1.1)
		var k: float = swing_t / swing_dur
		needle = bank_dir * sin(k * PI)
		bank = needle * 0.55
		needle_pivot.rotation = needle * 0.66
		rig.rotation.z = bank * 0.32 + sin(time * 1.6) * 0.02
		meter_fill.size = Vector2(520.0 * lean_progress, 12)
		_set_warn(0.08 + absf(needle) * 0.2)
		if lean_progress >= 0.995:
			_begin_buckle()
	elif phase == "buckle":
		belt = maxf(0.0, belt - BELT_DECAY * dt)
		belt_fill.size = Vector2(480.0 * belt, 16)
		belt_pct.text = "%d%%" % int(round(belt * 100.0))
		rig.rotation.z = sin(time * 3.4) * 0.22
		rig.rotation.x = sin(time * 2.1) * 0.06
		shake = maxf(shake, 0.35 + sin(time * 6.0) * 0.2)
		_set_warn(0.12 + absf(sin(time * 4.0)) * 0.2)
		if belt >= 1.0:
			_finish()
	elif phase == "done":
		rig.rotation.z = sin(time * 1.4) * 0.06
		_set_warn(0.1 + sin(time * 2.0) * 0.04)
	elif phase == "impact":
		_set_warn(0.1 + sin(time * 2.0) * 0.05)

	# belt swings around while you fight for it
	if belt_grp != null:
		var sway: float = sin(time * 1.2) * 0.08
		if phase == "lean":
			sway = sin(time * 2.6) * 0.5 + needle * 0.5
		elif phase == "buckle":
			sway = sin(time * 5.4) * 0.7
		belt_grp.rotation.z = 0.24 + sway * 0.5
		belt_grp.rotation.x = 0.35 + sway * 0.25
		if phase == "done":
			belt_grp.position = belt_grp.position.lerp(Vector3(0.24, -0.44, -0.16), 1.0 - exp(-6.0 * dt))
			belt_grp.rotation.z = 0.05
			belt_grp.rotation.x = 0.1
		if belt_glow != null:
			var on: bool = phase == "buckle" or phase == "lean"
			belt_glow.light_energy = 0.55 + absf(sin(time * 5.0)) * 1.1 if on else 0.12

	Audio.rotor_intensity(0.6 + (0.3 if doors_off else 0.0))


func _update_wind(dt: float) -> void:
	if wind_streaks.is_empty():
		var mat := Mats.glow_sprite("smoke.png", Color(0.72, 0.82, 1.0))
		for i in 26:
			var s := Sprite3D.new()
			s.texture = Mats.tex("smoke.png")
			s.pixel_size = 0.004
			s.shaded = false
			s.billboard = BaseMaterial3D.BILLBOARD_ENABLED
			s.modulate = Color(0.75, 0.85, 1.0, 0.5)
			s.position = Vector3(randf_range(1.3, 2.6), randf_range(-0.5, 0.9), randf_range(-2.0, 1.6))
			s.scale = Vector3(0.6, 0.12, 1.0)
			rig.add_child(s)
			wind_streaks.append(s)
	for s in wind_streaks:
		var node := s as Node3D
		node.position.z += (26.0 if doors_off else 9.0) * dt
		if node.position.z > 2.0:
			node.position.z = -2.2
			node.position.y = randf_range(-0.5, 0.9)


func mouse_motion(_rel: Vector2) -> void:
	pass
