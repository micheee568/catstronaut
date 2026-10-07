import React from "react";
import {ASceneModel2D} from "../../anigraph/starter/Scene2D/ASceneModel2D";
import {AppState, GetAppState, V2} from "../../anigraph";
import {
    EffectsParticleSystemModel,
    LabCatPlayerModel,
    PlatformFieldModel,
    PowerupModel,
    RocketPowerupBehavior
} from "./nodes";

/**
 * # The Doodle Jump scene model
 *
 * Holds the game rules that involve *several* nodes: landing (player vs. platforms), the camera following the
 * player, the score, and game over. Everything a single node does by itself (gravity, wrapping, sliding) lives in
 * that node's own class.
 *
 * Per frame (`timeUpdate`): update the nodes, check for a landing, move the camera up, recycle platforms, check
 * for game over.
 */
export class DoodleJumpSceneModel extends ASceneModel2D{
    player!: LabCatPlayerModel;
    field!: PlatformFieldModel;
    effects!: EffectsParticleSystemModel;

    /** The powerup Lab Cat is currently using (a collected rocket, say), and how long it has been active. */
    activePowerup?: PowerupModel;
    activeElapsed = 0;

    /** Highest height reached this game (the score), and the best over all games. */
    score: number = 0;
    best: number = 0;
    gameOver: boolean = false;

    /** Held-key state, so pressing left then right (and releasing one) behaves sensibly. */
    leftHeld = false;
    rightHeld = false;

    /** 1st: controls and the score display under the canvas. */
    initAppState(appState: AppState){
        super.initAppState(appState);
        LabCatPlayerModel.SetAppState(appState);
        EffectsParticleSystemModel.SetAppState(appState);
        RocketPowerupBehavior.SetAppState(appState);
        // Custom content for the area below the canvas. It re-renders when `appState.updateComponents()` is called.
        appState.setReactGUIBottomContentFunction(()=>React.createElement(
            "div", {style: {padding: "6px 12px", fontSize: "1.2rem"}},
            `Score ${this.score}   Best ${this.best}   (←/→ or A/D to move, R to restart)`
        ));
        // The game-over popup, drawn over the middle of the canvas. It lives in the top GUI area (inside the card
        // that holds the canvas), and only exists while the game is over.
        appState.setReactGUIContentFunction(()=>this.gameOver ? this.renderGameOverPopup() : null);
    }

    /**
     * The game-over popup: a small panel with the score, the best score and a restart button. It is positioned
     * over the middle of the square canvas (`--canvas-side` is the canvas's side, defined in `Component/style.ts`).
     */
    renderGameOverPopup(){
        const h = React.createElement;
        return h("div", {
                style: {
                    position: "absolute",
                    left: "50%",
                    top: "calc(33px + var(--canvas-side) / 2)",
                    transform: "translate(-50%, -50%)",
                    zIndex: 10,
                    minWidth: "220px",
                    padding: "20px 28px",
                    textAlign: "center",
                    fontSize: "1rem",
                    fontWeight: "normal",
                    color: "#222",
                    background: "rgba(255, 255, 255, 0.95)",
                    border: "2px solid #4caf50",
                    borderRadius: "12px",
                    boxShadow: "0 4px 16px rgba(0, 0, 0, 0.3)",
                }
            },
            h("div", {style: {fontSize: "1.6rem", fontWeight: "bold", marginBottom: "8px"}}, "Game over!"),
            h("div", {style: {fontSize: "1.2rem"}}, `Score: ${this.score}`),
            h("div", {style: {marginBottom: "14px"}}, `Best: ${this.best}`),
            h("button", {
                className: "btn btn-success",
                onClick: ()=>{
                    this.restart();
                    // The button took keyboard focus; give it back to the canvas so the arrow keys work again.
                    (document.querySelector(".anigraphcontainer canvas") as HTMLElement | null)?.focus();
                }
            }, "Restart")
        );
    }

    /** 2nd: load files. */
    async PreloadAssets(): Promise<void> {
        await super.PreloadAssets();
        await LabCatPlayerModel.PreloadAssets();
        await EffectsParticleSystemModel.PreloadAssets();
        await RocketPowerupBehavior.PreloadAssets();
    }

    /** 3rd: build the scene. */
    async initScene(){
        this.field = new PlatformFieldModel();
        this.effects = new EffectsParticleSystemModel();
        this.field.effects = this.effects;
        this.player = new LabCatPlayerModel();
        this.addNode(this.field);
        this.addNode(this.effects);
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
        // Start just above the starting platform (its top is at StartPlatformY + 0.25) so she falls onto it and bounces.
        this.player.resetTo(V2(0, PlatformFieldModel.StartPlatformY + 1.5));
        GetAppState().updateComponents();
    }

    /** The world y of the bottom edge of the screen (the camera is centered; it sees `sceneScale` up and down). */
    get viewBottom(): number {
        return this.cameraModel.prsa.position.y - this.sceneScale;
    }

    /** Called every frame by the controller. */
    timeUpdate(t: number){
        if(this.gameOver){ return; }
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

        // Camera: only ever moves up, and follows once Lab Cat passes the middle of the screen.
        const camera = this.cameraModel.prsa;
        if(this.player.prsa.position.y > camera.position.y){
            camera.position = V2(0, this.player.prsa.position.y);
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
            if(pu.prsa.position.minus(this.player.prsa.position).L2() < DoodleJumpSceneModel.PickupRadius){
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
        switch(key.toLowerCase()){
            case "arrowleft": case "a": this.leftHeld = true; break;
            case "arrowright": case "d": this.rightHeld = true; break;
            case "r": case " ": this.restart(); return;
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
