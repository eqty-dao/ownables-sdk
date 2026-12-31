#![cfg_attr(target_arch = "wasm32", no_main)]

use std::cell::RefCell;

const WIDTH: f32 = 1280.0;
const HEIGHT: f32 = 720.0;
const SHIP_Y: f32 = 628.0;
const HEADER: usize = 8;
const ROW: usize = 6;
const MAX_ENTITIES: usize = 384;

#[derive(Clone, Copy)]
struct Enemy {
    x: f32,
    y: f32,
    vx: f32,
    kind: u8,
    hp: u8,
    seed: f32,
}

#[derive(Clone, Copy)]
struct Shot {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    hostile: bool,
}

struct Burst {
    x: f32,
    y: f32,
    age: f32,
    large: bool,
}

struct Game {
    x: f32,
    tilt: f32,
    health: u8,
    wave: u8,
    score: u32,
    state: u8,
    elapsed: f32,
    intro: f32,
    shot_in: f32,
    attack_in: f32,
    immunity: f32,
    wave_time: f32,
    random: u32,
    enemies: Vec<Enemy>,
    shots: Vec<Shot>,
    bursts: Vec<Burst>,
    frame: [f32; HEADER + ROW * MAX_ENTITIES],
}

impl Game {
    fn new() -> Self {
        Self {
            x: WIDTH / 2.0,
            tilt: 0.0,
            health: 3,
            wave: 0,
            score: 0,
            state: 0,
            elapsed: 0.0,
            intro: 0.0,
            shot_in: 0.0,
            attack_in: 0.0,
            immunity: 0.0,
            wave_time: 0.0,
            random: 0x7f31_2a95,
            enemies: Vec::new(),
            shots: Vec::new(),
            bursts: Vec::new(),
            frame: [0.0; HEADER + ROW * MAX_ENTITIES],
        }
    }

    fn next_wave(&mut self) {
        self.wave += 1;
        self.shots.clear();
        self.intro = 1.65;
        self.wave_time = 0.0;
        self.attack_in = 1.25;

        let (columns, rows) = match self.wave {
            1 => (7, 2),
            2 => (8, 3),
            _ => (9, 3),
        };
        for row in 0..rows {
            for column in 0..columns {
                let x = WIDTH / 2.0 + (column as f32 - (columns - 1) as f32 / 2.0) * 84.0;
                let kind = if self.wave == 3 && row == 0 {
                    2
                } else {
                    (row % 2) as u8
                };
                self.enemies.push(Enemy {
                    x,
                    y: 170.0
                        + row as f32 * 67.0
                        + (column as f32 - columns as f32 / 2.0).abs() * 5.0,
                    vx: x,
                    kind,
                    hp: if kind == 2 { 3 } else { 1 },
                    seed: row as f32 * 1.7 + column as f32 * 0.58,
                });
            }
        }
        if self.wave == 3 {
            self.enemies.push(Enemy {
                x: WIDTH / 2.0,
                y: 109.0,
                vx: WIDTH / 2.0,
                kind: 3,
                hp: 16,
                seed: 0.0,
            });
        }
    }

    fn step(&mut self, dt: f32, axis: f32, target: f32) {
        if self.state != 1 {
            return;
        }
        let dt = dt.clamp(0.0, 0.05);
        self.elapsed += dt;
        self.immunity = (self.immunity - dt).max(0.0);
        let speed = if target >= 0.0 {
            ((target - self.x) * 12.0).clamp(-850.0, 850.0)
        } else {
            axis.clamp(-1.0, 1.0) * 535.0
        };
        self.x = (self.x + speed * dt).clamp(39.0, WIDTH - 39.0);
        self.tilt += (speed / 850.0 - self.tilt) * (dt * 10.0).min(1.0);
        self.bursts.retain_mut(|burst| {
            burst.age += dt;
            burst.age < 0.44
        });

        if self.intro > 0.0 {
            self.intro -= dt;
        } else {
            self.wave_time += dt;
            self.shot_in -= dt;
            self.attack_in -= dt;
            let sweep = (self.wave_time * (0.72 + self.wave as f32 * 0.14)).sin() * 204.0;
            let descend = (self.wave_time * (4.0 + self.wave as f32 * 2.2)).min(238.0);

            for enemy in &mut self.enemies {
                enemy.x = enemy.vx + sweep + (self.wave_time * 2.4 + enemy.seed).sin() * 16.0;
            }

            if self.shot_in <= 0.0 {
                self.shot_in = 0.155;
                let offset = if (self.elapsed * 7.0) as u32 % 2 == 0 {
                    -9.0
                } else {
                    9.0
                };
                self.shots.push(Shot {
                    x: self.x + offset,
                    y: SHIP_Y - 22.0,
                    vx: 0.0,
                    vy: -790.0,
                    hostile: false,
                });
            }
            if self.attack_in <= 0.0 && !self.enemies.is_empty() {
                self.random = self
                    .random
                    .wrapping_mul(1_664_525)
                    .wrapping_add(1_013_904_223);
                let attacker = self.enemies[(self.random >> 16) as usize % self.enemies.len()];
                let y = attacker.y + descend;
                let vx = ((self.x - attacker.x) * 0.52).clamp(-290.0, 290.0);
                let speed = 211.0 + self.wave as f32 * 42.0;
                self.shots.push(Shot {
                    x: attacker.x,
                    y: y + 15.0,
                    vx,
                    vy: speed,
                    hostile: true,
                });
                if self.wave == 3 {
                    self.shots.push(Shot {
                        x: attacker.x,
                        y: y + 15.0,
                        vx: vx + if vx > 0.0 { -105.0 } else { 105.0 },
                        vy: speed - 32.0,
                        hostile: true,
                    });
                }
                self.attack_in = (0.94 - self.wave as f32 * 0.17).max(0.36);
            }

            self.shots.retain_mut(|shot| {
                shot.x += shot.vx * dt;
                shot.y += shot.vy * dt;
                if shot.y < -30.0
                    || shot.y > HEIGHT + 25.0
                    || shot.x < -25.0
                    || shot.x > WIDTH + 25.0
                {
                    return false;
                }
                if shot.hostile {
                    if self.immunity <= 0.0
                        && (shot.x - self.x).abs() < 23.0
                        && (shot.y - SHIP_Y).abs() < 18.0
                    {
                        self.health -= 1;
                        self.immunity = 1.35;
                        self.bursts.push(Burst {
                            x: self.x,
                            y: SHIP_Y,
                            age: 0.0,
                            large: true,
                        });
                        if self.health == 0 {
                            self.state = 2;
                        }
                        return false;
                    }
                    return true;
                }

                if let Some(index) = self.enemies.iter().position(|enemy| {
                    let radius = if enemy.kind == 3 { 53.0 } else { 23.0 };
                    (enemy.x - shot.x).abs() < radius && (enemy.y + descend - shot.y).abs() < 19.0
                }) {
                    let enemy = &mut self.enemies[index];
                    enemy.hp -= 1;
                    let destroyed = enemy.hp == 0;
                    self.bursts.push(Burst {
                        x: if destroyed { enemy.x } else { shot.x },
                        y: enemy.y + descend,
                        age: 0.0,
                        large: destroyed,
                    });
                    self.score += if destroyed {
                        [100, 150, 300, 1800][enemy.kind as usize]
                    } else {
                        10
                    };
                    if destroyed {
                        self.enemies.swap_remove(index);
                    }
                    return false;
                }
                true
            });

            if self.enemies.is_empty() && self.state == 1 {
                self.score += 250 * self.wave as u32;
                if self.wave == 3 {
                    self.state = 3;
                } else {
                    self.next_wave();
                }
            }
        }
    }

    fn snapshot(&mut self) -> *const f32 {
        self.frame[..HEADER].copy_from_slice(&[
            self.state as f32,
            self.score as f32,
            self.wave as f32,
            self.health as f32,
            self.intro,
            self.elapsed,
            self.enemies
                .iter()
                .find(|enemy| enemy.kind == 3)
                .map_or(0.0, |enemy| enemy.hp as f32),
            0.0,
        ]);
        let descend = (self.wave_time * (4.0 + self.wave as f32 * 2.2)).min(238.0);
        let entities = std::iter::once([0.0, self.x, SHIP_Y, self.tilt, self.immunity, 0.0])
            .chain(self.enemies.iter().map(|enemy| {
                [
                    1.0,
                    enemy.x,
                    enemy.y + descend,
                    enemy.kind as f32,
                    enemy.seed,
                    enemy.hp as f32,
                ]
            }))
            .chain(self.shots.iter().map(|shot| {
                [
                    if shot.hostile { 3.0 } else { 2.0 },
                    shot.x,
                    shot.y,
                    shot.vx,
                    shot.vy,
                    0.0,
                ]
            }))
            .chain(self.bursts.iter().map(|burst| {
                [
                    4.0,
                    burst.x,
                    burst.y,
                    burst.age,
                    if burst.large { 1.0 } else { 0.0 },
                    0.0,
                ]
            }));
        let mut count = 0;
        for (row, entity) in self.frame[HEADER..].chunks_exact_mut(ROW).zip(entities) {
            row.copy_from_slice(&entity);
            count += 1;
        }
        self.frame[7] = count as f32;
        self.frame.as_ptr()
    }
}

thread_local! {
    static GAME: RefCell<Game> = RefCell::new(Game::new());
}

#[unsafe(no_mangle)]
pub extern "C" fn start() {
    GAME.with(|game| {
        let mut game = game.borrow_mut();
        *game = Game::new();
        game.state = 1;
        game.next_wave();
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn tick(dt: f32, axis: f32, target: f32) {
    GAME.with(|game| game.borrow_mut().step(dt, axis, target));
}

#[unsafe(no_mangle)]
pub extern "C" fn snapshot() -> *const f32 {
    GAME.with(|game| game.borrow_mut().snapshot())
}

#[cfg(not(target_arch = "wasm32"))]
fn main() {}
