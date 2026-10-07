import React from "react";
import "./Catstronaut.css";

/**
 * The parts of the Cat-stronaut interface that are drawn over or under the canvas: the instructions popup, the "?"
 * button that opens it, the game-over popup and the score line. Each one is a small function that returns React
 * elements. They hold no game state: the scene model decides which ones to show and passes in what they do when a
 * button is clicked. The styling is in `Catstronaut.css`.
 */

/** Gives keyboard focus back to the canvas. Clicking a button takes it away, and the arrow keys need it. */
export function focusCanvas(){
    (document.querySelector(".anigraphcontainer canvas") as HTMLElement | null)?.focus();
}

/** One line of the platform legend: a small bar in the platform's color, then what it does. */
function LegendItem(props: {color: string, label: string}){
    return (
        <div className="cat-legend-item">
            <span className="cat-legend-platform" style={{background: props.color}}></span>
            {props.label}
        </div>
    );
}

/** The instructions popup. `onClose` is called by its button. */
export function HelpPopup(props: {onClose: ()=>void}){
    return (
        <div className="cat-popup">
            <h2>How to play</h2>
            <p>Move: <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd></p>
            <p>Restart: <kbd>R</kbd> or <kbd>Space</kbd></p>
            <p>Draw yarn: drag the mouse. Lab Cat bounces off it once.</p>
            <p>Show this help: <kbd>?</kbd></p>
            <p>Lab Cat bounces by herself. Climb as high as you can and don't fall!</p>
            <div className="cat-legend">
                <LegendItem color="#4caf50" label="Bouncy"/>
                <LegendItem color="#2196f3" label="Slides side to side"/>
                <LegendItem color="#8d6e63" label="Breaks, no bounce"/>
            </div>
            <p>Grab a rocket to fly up.</p>
            <button onClick={props.onClose}>Let's go!</button>
        </div>
    );
}

/** The round "?" button in the corner of the canvas. `onClick` shows the instructions. */
export function HelpButton(props: {onClick: ()=>void}){
    return <button className="cat-help-button" title="How to play" onClick={props.onClick}>?</button>;
}

/** The game-over popup: the score, the best score and a restart button. */
export function GameOverPopup(props: {score: number, best: number, onRestart: ()=>void}){
    return (
        <div className="cat-popup">
            <h2>Game over!</h2>
            <p>Score: {props.score}</p>
            <p>Best: {props.best}</p>
            <button onClick={props.onRestart}>Restart</button>
        </div>
    );
}

/** The score line under the canvas, with a bar showing how much yarn is left (`ink` is from 0 to 1). */
export function ScoreBar(props: {score: number, best: number, ink: number}){
    return (
        <div className="cat-score">
            Score {props.score} &nbsp; Best {props.best} &nbsp; Yarn
            <span className="cat-ink">
                <span className="cat-ink-fill" style={{width: Math.round(100*props.ink) + "%"}}></span>
            </span>
        </div>
    );
}

/** The banner at the top of the canvas that announces a new biome. */
export function BiomeBanner(props: {text: string}){
    return <div className="cat-banner">{props.text}</div>;
}
