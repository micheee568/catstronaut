import React from "react";
import {ASceneModel2D} from "../../anigraph/starter/Scene2D";
import {AppState, AssetManager, Color, GetAppState, V2, Vec2} from "../../anigraph";
import {focusCanvas, GameOverPopup, HelpButton, HelpPopup, Message, ScoreBar} from "./CatstronautOverlays";
import {
    Biome,
    Biomes,
    EffectsParticleSystemModel,
    LabCatPlayerModel,
    PlatformFieldModel,
    PowerupModel,
    RocketPowerupBehavior,
    SkyBackdropModel,
    YarnStrandModel
} from "./nodes";

/**
 * # The Cat-stronaut scene model
 *
 * Holds the game rules that involve *several* nodes: landing (player vs. platforms), the camera following the
 * player, the score, and game over. Everything a single node does by itself (gravity, wrapping, sliding) lives in
 * that node's own class.
 *
 * Per frame (`timeUpdate`): update the nodes, check for a landing, move the camera up, recycle platforms, check
 * for game over.
 */
export class CatstronautSceneModel extends ASceneModel2D {
    player!: LabCatPlayerModel;
    field!: PlatformFieldModel;
    effects!: EffectsParticleSystemModel;
    sky!: SkyBackdropModel;
    yarn!: YarnStrandModel;

    static SpaceTextureName = "CatstronautSpace";

    yarnInk: number = 0;

    biomeName: string = "";
    /** The message to show over the game right now, such as "Entering The Storm" (empty when none is showing). */
    message: string = "";

    activePowerup?: PowerupModel;
    activeElapsed = 0;

    score: number = 0;
    best: number = 0;
    gameOver: boolean = false;

    showHelp: boolean = true;

    leftHeld = false;
    rightHeld = false;

    initAppState(appState: AppState) {
        super.initAppState(appState);
        LabCatPlayerModel.SetAppState(appState);
        EffectsParticleSystemModel.SetAppState(appState);
        RocketPowerupBehavior.SetAppState(appState);
        YarnStrandModel.SetAppState(appState);
        appState.setReactGUIBottomContentFunction(() => <ScoreBar score={this.score} best={this.best}
                                                                  ink={this.yarnInk / this.maxInk}/>);
        appState.setReactGUIContentFunction(() => (
            <>
                {this.message && !this.showHelp && <Message text={this.message}/>}
                <HelpButton onClick={() => this.setShowHelp(!this.showHelp)}/>
                {this.showHelp && <HelpPopup onClose={() => this.setShowHelp(false)}/>}
                {this.gameOver && !this.showHelp && (
                    <GameOverPopup score={this.score} best={this.best} onRestart={() => {
                        this.restart();
                        focusCanvas();
                    }}/>
                )}
            </>
        ));
    }

    setShowHelp(show: boolean) {
        this.showHelp = show;
        GetAppState().updateComponents();
        focusCanvas();
    }

    async PreloadAssets(): Promise<void> {
        await super.PreloadAssets();
        await LabCatPlayerModel.PreloadAssets();
        await EffectsParticleSystemModel.PreloadAssets();
        await RocketPowerupBehavior.PreloadAssets();
        await AssetManager.loadTexture("./images/SpaceBG.jpg", CatstronautSceneModel.SpaceTextureName);
    }

    async initScene() {
        this.sky = new SkyBackdropModel();
        this.addNode(this.sky);
        this.field = new PlatformFieldModel();
        this.effects = new EffectsParticleSystemModel();
        this.field.effects = this.effects;
        this.player = new LabCatPlayerModel();
        this.addNode(this.field);
        this.addNode(this.effects);
        this.yarn = new YarnStrandModel();
        this.addNode(this.yarn);
        this.addNode(this.player);
        this.restart();
    }

    restart() {
        this.gameOver = false;
        this.score = 0;
        this.leftHeld = this.rightHeld = false;
        this.cameraModel.convertTransformToPRSA();
        this.cameraModel.prsa.position = V2(0, 0);
        this.effects.clear();
        this.activePowerup?.behavior?.onEnd(this.player);
        this.activePowerup = undefined;
        this.activeElapsed = 0;
        this.field.reset();
        this.yarn.snap();
        this.yarnInk = this.maxInk;
        this.sky.followCamera(0);
        this.setBiome(Biomes.BiomeAt(0));
        this.player.resetTo(V2(0, PlatformFieldModel.StartPlatformY + 1.5));
        GetAppState().updateComponents();
    }

    get maxInk(): number {
        return GetAppState().getState(YarnStrandModel.ControlKeys.MaxInk);
    }

    get inSpace(): boolean {
        return this.sky.inSpace;
    }

    setBiome(biome: Biome, announce: boolean = false) {
        if (biome.name === this.biomeName) {
            return;
        }
        this.biomeName = biome.name;
        if (!announce) {
            return;
        }
        // Show "Entering ..." over the game for two seconds.
        const message = "Entering " + biome.name;
        this.message = message;
        GetAppState().updateComponents();
        setTimeout(() => {
            if (this.message === message) {
                this.message = "";
                GetAppState().updateComponents();
            }
        }, 2000);
    }

    get viewBottom(): number {
        return this.cameraModel.prsa.position.y - this.sceneScale;
    }

    timeUpdate(t: number) {
        if (this.gameOver || this.showHelp) {
            return;
        }
        this.updateActivePowerup();
        this.player.timeUpdate(t);
        this.field.timeUpdate(t);
        this.carryActivePowerup();
        this.checkPowerupPickup();

        this.checkLanding();

        this.effects.timeUpdate(t);
        if (this.player.velocity.y > 0 && !this.activePowerup) {
            this.effects.emitSparkleTrail(V2(this.player.prsa.position.x, this.player.feetY), this.effects.dt);
        }

        this.yarnInk = Math.min(this.maxInk, this.yarnInk + this.effects.dt * GetAppState().getState(YarnStrandModel.ControlKeys.InkRecharge));
        this.updateInkDisplay();

        const camera = this.cameraModel.prsa;
        if (this.player.prsa.position.y > camera.position.y) {
            camera.position = V2(0, this.player.prsa.position.y);
        }
        this.sky.followCamera(camera.position.y);
        this.setBiome(Biomes.BiomeAt(camera.position.y), true);

        if (this.yarn.status !== "hidden" && this.yarn.highestY < this.viewBottom) {
            this.yarn.snap();
        }

        this.field.recycleBelow(this.viewBottom);

        const height = Math.max(this.score, Math.floor(camera.position.y));
        if (height !== this.score) {
            this.score = height;
            this.best = Math.max(this.best, this.score);
            GetAppState().updateComponents();
        }

        if (this.player.feetY < this.viewBottom) {
            this.gameOver = true;
            GetAppState().updateComponents();
        }
    }

    checkLanding() {
        const player = this.player;
        if (player.velocity.y >= 0) {
            return;
        }
        const x = player.prsa.position.x;
        const jumpSpeed: number = GetAppState().getState(LabCatPlayerModel.ControlKeys.JumpSpeed);
        for (const p of this.field.platforms) {
            if (!p.visible) {
                continue;
            }
            const crossed = player.previousFeetY >= p.top && player.feetY <= p.top;
            if (crossed && x >= p.left && x <= p.right) {
                const speed = p.behavior.onLand(p, player, jumpSpeed, this.field.world);
                if (speed !== null) {
                    player.jump(speed);
                }
                return;
            }
        }
        const yarnY = this.yarn.surfaceYAt(x);
        if (yarnY !== undefined && player.previousFeetY >= yarnY && player.feetY <= yarnY) {
            player.jump(jumpSpeed);
            this.effects.emitDebris(V2(x, yarnY), 1.5, Color.FromString("#ff6fa5"));
            this.yarn.snap();
        }
    }

    shownInkPercent: number = 100;

    updateInkDisplay() {
        const percent = Math.round(100 * this.yarnInk / this.maxInk);
        if (percent !== this.shownInkPercent) {
            this.shownInkPercent = percent;
            GetAppState().updateComponents();
        }
    }

    onYarnStart(point: Vec2) {
        if (this.showHelp || this.gameOver || this.yarnInk <= 0) {
            return;
        }
        this.yarn.begin(point);
    }

    onYarnMove(point: Vec2) {
        if (this.showHelp || this.gameOver) {
            return;
        }
        this.yarnInk -= this.yarn.extend(point, this.yarnInk);
        this.updateInkDisplay();
    }

    onYarnEnd() {
        this.yarn.finish();
    }

    updateActivePowerup() {
        const powerup = this.activePowerup;
        if (!powerup || !powerup.behavior) {
            return;
        }
        const dt = this.effects.dt;
        this.activeElapsed += dt;
        if (this.activeElapsed >= powerup.behavior.duration) {
            powerup.behavior.onEnd(this.player);
            powerup.hide();
            this.activePowerup = undefined;
        } else {
            powerup.behavior.whileActive(this.player, this.effects, dt);
        }
    }

    carryActivePowerup() {
        const powerup = this.activePowerup;
        if (powerup && powerup.behavior) {
            powerup.prsa.position = this.player.prsa.position.plus(powerup.behavior.carryOffset);
        }
    }

    checkPowerupPickup() {
        if (this.activePowerup) {
            return;
        }
        for (const pu of this.field.powerups) {
            if (!pu.visible || pu.collected || !pu.behavior) {
                continue;
            }
            if (pu.prsa.position.minus(this.player.prsa.position).L2() < CatstronautSceneModel.PickupRadius) {
                pu.collected = true;
                pu.platform = undefined;
                this.activePowerup = pu;
                this.activeElapsed = 0;
                pu.behavior.onCollect(this.player);
                return;
            }
        }
    }

    static PickupRadius = 1.1;

    updateDirection() {
        this.player.setMoveDirection((this.rightHeld ? 1 : 0) - (this.leftHeld ? 1 : 0));
    }

    onKeyDown(key: string) {
        if (this.showHelp) {
            if (["escape", "enter", " ", "?", "/", "h"].includes(key.toLowerCase())) {
                this.setShowHelp(false);
            }
            return;
        }
        switch (key.toLowerCase()) {
            case "arrowleft":
            case "a":
                this.leftHeld = true;
                break;
            case "arrowright":
            case "d":
                this.rightHeld = true;
                break;
            case "r":
            case " ":
                this.restart();
                return;
            case "?":
            case "/":
            case "h":
                this.setShowHelp(true);
                return;
        }
        this.updateDirection();
    }

    onKeyUp(key: string) {
        switch (key.toLowerCase()) {
            case "arrowleft":
            case "a":
                this.leftHeld = false;
                break;
            case "arrowright":
            case "d":
                this.rightHeld = false;
                break;
        }
        this.updateDirection();
    }
}
