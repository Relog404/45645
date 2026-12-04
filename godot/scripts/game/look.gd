class_name Look
extends RefCounted
## First-person look state shared by the player and the character rig.
## Two layers, exactly like the web build:
##   * aim  — where the barrel points (yaw/pitch), driven 1:1 by the mouse while aiming
##   * head — the camera. While aiming it is welded to `aim`; in hip-fire it lags behind
##            with a spring, so the head "follows" the weapon instead of snapping.

const PITCH_LIMIT := 1.35

var yaw: float = 0.0          # aim yaw (radians)
var pitch: float = 0.0        # aim pitch
var head_yaw: float = 0.0     # camera yaw (lagged in hip-fire)
var head_pitch: float = 0.0
var recoil: Vector2 = Vector2.ZERO
var shake: float = 0.0



func add_mouse(delta: Vector2, sensitivity: float, ads_weight: float, invert_y: bool) -> void:
	var s := 0.0022 * sensitivity * lerpf(1.0, 0.62, ads_weight)
	yaw -= delta.x * s
	var dy := delta.y * s
	if invert_y:
		dy = -dy
	pitch = clampf(pitch - dy, -PITCH_LIMIT, PITCH_LIMIT)


func update(dt: float, ads_weight: float) -> void:
	# Head follow: rigid while aiming, springy lag otherwise.
	var lag_speed := lerpf(9.0, 60.0, ads_weight)
	var k := 1.0 - exp(-lag_speed * dt)
	head_yaw = lerp_angle(head_yaw, yaw, k)
	head_pitch = lerpf(head_pitch, pitch, k)
	recoil = recoil.lerp(Vector2.ZERO, 1.0 - exp(-14.0 * dt))
	shake = maxf(0.0, shake - dt * 2.4)


func add_recoil(amount: float) -> void:
	recoil.x += randf_range(-0.6, 0.6) * amount
	recoil.y += amount
	pitch = clampf(pitch + amount * 0.55, -PITCH_LIMIT, PITCH_LIMIT)
	shake = maxf(shake, amount * 0.9)


func add_shake(amount: float) -> void:
	shake = maxf(shake, amount)


func camera_basis(ads_weight: float) -> Basis:
	## Camera orientation: head angles + a little recoil/shake kick.
	var y := head_yaw + recoil.x * 0.01 * (1.0 - ads_weight)
	var p := head_pitch + recoil.y * 0.012 * (1.0 - ads_weight)
	var b := Basis.from_euler(Vector3(p, y, 0.0))
	if shake > 0.001:
		var t := Time.get_ticks_msec() * 0.001
		b = b * Basis.from_euler(Vector3(
			sin(t * 41.0) * shake * 0.012,
			cos(t * 37.0) * shake * 0.012,
			sin(t * 29.0) * shake * 0.008))
	return b


func aim_basis() -> Basis:
	return Basis.from_euler(Vector3(pitch, yaw, 0.0))


func reset(new_yaw: float, new_pitch: float = 0.0) -> void:
	yaw = new_yaw
	pitch = new_pitch
	head_yaw = new_yaw
	head_pitch = new_pitch
	recoil = Vector2.ZERO
	shake = 0.0
