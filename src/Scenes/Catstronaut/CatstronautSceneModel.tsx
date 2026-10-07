import React from "react";
import {ASceneModel2D} from "../../anigraph/starter/Scene2D/ASceneModel2D";
import {AppState, AssetManager, Color, GetAppState, V2, Vec2} from "../../anigraph";
import {BiomeBanner, focusCanvas, GameOverPopup, HelpButton, HelpPopup, ScoreBar} from "./CatstronautOverlays";
import {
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
export class CatstronautSceneModel extends ASceneModel2D{
    player!: LabCatPlayerModel;
    field!: PlatformFieldModel;
    effects!: EffectsParticleSystemModel;
    sky!: SkyBackdropModel;
    yarn!: YarnStrandModel;

    /** The name the space background image is stored under. */
    static SpaceTextureName = "CatstronautSpace";

    /** How much yarn the player can still draw, in world units. It recharges over time. */
    yarnInk: number = 0;

    /** The biome Lab Cat is in, and the text of the "entering ..." banner (empty when no banner is showing). */
    biomeName: string = "";
    bannerText: string = "";

    /** The powerup Lab Cat is currently using (a collected rocket, say), and how long it has been active. */
    activePowerup?: PowerupModel;
    activeElapsed = 0;

    /** Highest height reached this game (the score), and the best over all games. */
    score: number = 0;
    best: number = 0;
    gameOver: boolean = false;

    /** Whether the instructions popup is showing. It starts open, and the game is paused while it is. */
    showHelp: boolean = true;

    /** Held-key state, so pressing left then right (and releasing one) behaves sensibly. */
    leftHeld = false;
    rightHeld = false;

    /** 1st: controls and the score display under the canvas. */
    initAppState(appState: AppState){
        super.initAppState(appState);
        LabCatPlayerModel.SetAppState(appState);
        EffectsParticleSystemModel.SetAppState(appState);
        RocketPowerupBehavior.SetAppState(appState);
        YarnStrandModel.SetAppState(appState);
        // The score under the canvas. It re-renders when `appState.updateComponents()` is called.
        appState.setReactGUIBottomContentFunction(()=><ScoreBar score={this.score} best={this.best} ink={this.yarnInk/this.maxInk}/>);
        // The popups over the canvas. The "?" button is always there. The instructions show when the game opens and
        // whenever "?" is clicked, and the game-over popup shows after a fall.
        appState.setReactGUIContentFunction(()=>(
            <>
                {this.bannerText && !this.showHelp && <BiomeBanner text={this.bannerText}/>}
                <HelpButton onClick={()=>this.setShowHelp(!this.showHelp)}/>
                {this.showHelp && <HelpPopup onClose={()=>this.setShowHelp(false)}/>}
                {this.gameOver && !this.showHelp && (
                    <GameOverPopup score={this.score} best={this.best} onRestart={()=>{
                        this.restart();
                        focusCanvas();
                    }}/>
                )}
            </>
        ));
    }

    /** Shows or hides the instructions. The game is paused while they are showing. */
    setShowHelp(show: boolean){
        this.showHelp = show;
        GetAppState().updateComponents();
        // The buttons took keyboard focus; give it back to the canvas so the keys keep working.
        focusCanvas();
    }

    /** 2nd: load files. */
    async PreloadAssets(): Promise<void> {
        await super.PreloadAssets();
        await LabCatPlayerModel.PreloadAssets();
        await EffectsParticleSystemModel.PreloadAssets();
        await RocketPowerupBehavior.PreloadAssets();
        await AssetManager.loadTexture("./images/SpaceBG.jpg", CatstronautSceneModel.SpaceTextureName);
    }

    /** 3rd: build the scene. */
    async initScene(){
        // The sky is added first so it is drawn behind everything.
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

    /** Starts a new game. */
    restart(){
        this.gameOver = false;
        this.score = 0;
        this.leftHeld = this.rightHeld = false;
        // The pan/zoom mode may have turned the camera transform into a Mat3; PRSA is needed to move it.
        this.cameraModel.convertTransformToPRSA();
        this.cameraModel.prsa.position = V2(0, 0);
        this.effects.clear();
        // Restarting mid-flight: end the powerup properly so its sound stops.
        this.activePowerup?.behavior?.onEnd(this.player);
        this.activePowerup = undefined;
        this.activeElapsed = 0;
        this.field.reset();
        this.yarn.snap();
        this.yarnInk = this.maxInk;
        this.sky.followCamera(0);
        this.setBiome(Biomes.At(0).name);
        // Start just above the starting platform (its top is at StartPlatformY + 0.25) so she falls onto it and bounces.
        this.player.resetTo(V2(0, PlatformFieldModel.StartPlatformY + 1.5));
        GetAppState().updateComponents();
    }

    /** The most yarn the player can have (a control-panel slider). */
    get maxInk(): number {
        return GetAppState().getState(YarnStrandModel.ControlKeys.MaxInk);
    }

    /** True once the screen is entirely space, so the controller shows the space image instead of the sky. */
    get inSpace(): boolean {
        return this.sky.inSpace;
    }

    /**
     * Remembers the biome Lab Cat is in. When it changes (not at the start of a game), the "entering ..." banner
     * shows for two seconds.
     */
    setBiome(name: string, announce: boolean = false){
        if(name === this.biomeName){ return; }
        this.biomeName = name;
        if(!announce){ return; }
        this.bannerText = "Entering " + name;
        GetAppState().updateComponents();
        setTimeout(()=>{
            if(this.bannerText === "Entering " + name){
                this.bannerText = "";
                GetAppState().updateComponents();
            }
        }, 2000);
    }

    /** The world y of the bottom edge of the screen (the camera is centered; it sees `sceneScale` up and down). */
    get viewBottom(): number {
        return this.cameraModel.prsa.position.y - this.sceneScale;
    }

    /** Called every frame by the controller. */
    timeUpdate(t: number){
        if(this.gameOver || this.showHelp){ return; }
        // An active powerup acts before Lab Cat moves, so e.g. a rocket sets her velocity for this frame.
        this.updateActivePowerup();
        this.player.timeUpdate(t);
        this.field.timeUpdate(t);
        this.carryActivePowerup();
        this.checkPowerupPickup();

        this.checkLanding();

        // Particles: update them, and leave a sparkle trail at Lab Cat's feet while she is rising.
        this.effects.timeUpdate(t);
        // (While a powerup is active, its own particles replace the sparkles.)
        if(this.player.velocity.y > 0 && !this.activePowerup){
            this.effects.emitSparkleTrail(V2(this.player.prsa.position.x, this.player.feetY), this.effects.dt);
        }

        // Yarn: the ink slowly refills.
        this.yarnInk = Math.min(this.maxInk, this.yarnInk + this.effects.dt*GetAppState().getState(YarnStrandModel.ControlKeys.InkRecharge));
        this.updateInkDisplay();

        // Camera: only ever moves up, and follows once Lab Cat passes the middle of the screen.
        const camera = this.cameraModel.prsa;
        if(this.player.prsa.position.y > camera.position.y){
            camera.position = V2(0, this.player.prsa.position.y);
        }
        // The sky follows the camera and changes color with height; a new biome gets a banner.
        this.sky.followCamera(camera.position.y);
        this.setBiome(Biomes.At(camera.position.y).name, true);
        // A strand that has fallen off the bottom of the screen is gone.
        if(this.yarn.status !== "hidden" && this.yarn.highestY < this.viewBottom){
            this.yarn.snap();
        }

        this.field.recycleBelow(this.viewBottom);

        // Score = height climbed (rounded down to whole units).
        const height = Math.max(this.score, Math.floor(camera.position.y));
        if(height !== this.score){
            this.score = height;
            this.best = Math.max(this.best, this.score);
            GetAppState().updateComponents();
        }

        if(this.player.feetY < this.viewBottom){
            this.gameOver = true;
            GetAppState().updateComponents();
        }
    }

    /**
     * Lab Cat lands when she is falling and her feet moved from above a platform's top to below it this frame while
     * she overlaps it horizontally. (Comparing with the previous frame stops her from tunneling through.)
     */
    checkLanding(){
        const player = this.player;
        if(player.velocity.y >= 0){ return; }
        const x = player.prsa.position.x;
        const jumpSpeed: number = GetAppState().getState(LabCatPlayerModel.ControlKeys.JumpSpeed);
        for(const p of this.field.platforms){
            if(!p.visible){ continue; }
            const crossed = player.previousFeetY >= p.top && player.feetY <= p.top;
            if(crossed && x >= p.left && x <= p.right){
                const speed = p.behavior.onLand(p, player, jumpSpeed, this.field.world);
                if(speed !== null){ player.jump(speed); }
                return;
            }
        }
        // No platform was landed on: she may land on the yarn instead. The yarn bounces her once, then snaps.
        const yarnY = this.yarn.surfaceYAt(x);
        if(yarnY !== undefined && player.previousFeetY >= yarnY && player.feetY <= yarnY){
            player.jump(jumpSpeed);
            this.effects.emitDebris(V2(x, yarnY), 1.5, Color.FromString("#ff6fa5"));
            this.yarn.snap();
        }
    }

    /** The ink percentage the yarn meter last showed. The meter is only redrawn when this changes. */
    shownInkPercent: number = 100;

    /** Redraws the yarn meter if the ink has changed by a whole percent since it was last drawn. */
    updateInkDisplay(){
        const percent = Math.round(100*this.yarnInk/this.maxInk);
        if(percent !== this.shownInkPercent){
            this.shownInkPercent = percent;
            GetAppState().updateComponents();
        }
    }

    /** The mouse was pressed at `point` (world coordinates): start drawing a strand, if there is any ink. */
    onYarnStart(point: Vec2){
        if(this.showHelp || this.gameOver || this.yarnInk <= 0){ return; }
        this.yarn.begin(point);
    }

    /** The mouse moved while pressed: extend the strand, spending ink for the length added. */
    onYarnMove(point: Vec2){
        if(this.showHelp || this.gameOver){ return; }
        this.yarnInk -= this.yarn.extend(point, this.yarnInk);
        this.updateInkDisplay();
    }

    /** The mouse was released: the strand is finished. */
    onYarnEnd(){
        this.yarn.finish();
    }

    /** Runs the active powerup's per-frame behavior, and ends it when its duration is over. */
    updateActivePowerup(){
        const powerup = this.activePowerup;
        if(!powerup || !powerup.behavior){ return; }
        const dt = this.effects.dt;
        this.activeElapsed += dt;
        if(this.activeElapsed >= powerup.behavior.duration){
            powerup.behavior.onEnd(this.player);
            powerup.hide();
            this.activePowerup = undefined;
        }else{
            powerup.behavior.whileActive(this.player, this.effects, dt);
        }
    }

    /** Keeps the active powerup's shape attached to Lab Cat. */
    carryActivePowerup(){
        const powerup = this.activePowerup;
        if(powerup && powerup.behavior){
            powerup.prsa.position = this.player.prsa.position.plus(powerup.behavior.carryOffset);
        }
    }

    /** Collects an uncollected powerup that Lab Cat touches (within `PickupRadius`), if none is active. */
    checkPowerupPickup(){
        if(this.activePowerup){ return; }
        for(const pu of this.field.powerups){
            if(!pu.visible || pu.collected || !pu.behavior){ continue; }
            if(pu.prsa.position.minus(this.player.prsa.position).L2() < CatstronautSceneModel.PickupRadius){
                pu.collected = true;
                pu.platform = undefined;
                this.activePowerup = pu;
                this.activeElapsed = 0;
                pu.behavior.onCollect(this.player);
                return;
            }
        }
    }

    /** How close (world units) Lab Cat's center must be to a powerup's center to collect it. */
    static PickupRadius = 1.1;

    /** Recomputes the direction from which arrow keys are held. */
    updateDirection(){
        this.player.setMoveDirection((this.rightHeld ? 1 : 0) - (this.leftHeld ? 1 : 0));
    }

    onKeyDown(key: string){
        // While the instructions are up, the keys only close them (or toggle them with "?").
        if(this.showHelp){
            if(["escape", "enter", " ", "?", "/", "h"].includes(key.toLowerCase())){ this.setShowHelp(false); }
            return;
        }
        switch(key.toLowerCase()){
            case "arrowleft": case "a": this.leftHeld = true; break;
            case "arrowright": case "d": this.rightHeld = true; break;
            case "r": case " ": this.restart(); return;
            case "?": case "/": case "h": this.setShowHelp(true); return;
        }
        this.updateDirection();
    }

    onKeyUp(key: string){
        switch(key.toLowerCase()){
            case "arrowleft": case "a": this.leftHeld = false; break;
            case "arrowright": case "d": this.rightHeld = false; break;
        }
        this.updateDirection();
    }
}
