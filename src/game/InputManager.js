export class InputManager {
  constructor(domElement) {
    this.domElement = domElement;
    this.keys = new Set();
    this.mouseFire = false;
    this.ultimateRequested = false;
    this.rocketRequested = false;
    this.pauseCallback = null;

    // Optional pointer/touch dragging support
    this.pointerActive = false;
    this.pointerNdcX = 0;
    this.pointerNdcY = 0;

    this._onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        return;
      }
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);

      if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyQ' || code === 'KeyX') {
        this.ultimateRequested = true;
      }
      if ((code === 'KeyR' || code === 'KeyF') && !e.repeat) {
        this.rocketRequested = true;
      }
      if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
        if (this.pauseCallback) this.pauseCallback();
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (e.target !== this.domElement) return;
      if (e.button === 0) {
        this.mouseFire = true;
      } else if (e.button === 1) {
        e.preventDefault();
        this.rocketRequested = true;
      } else if (e.button === 2) {
        this.ultimateRequested = true;
      }
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) {
        this.mouseFire = false;
      }
    };

    this._onMouseMove = (e) => {
      const rect = this.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      this.pointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointerNdcY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    };

    this._onContextMenu = (e) => {
      if (e.target === this.domElement) {
        e.preventDefault();
      }
    };

    // Track specific touch identifier on the canvas so multi-touch (steering + tapping Ult/Pause) works smoothly!
    this.activeTouchId = null;

    this._onTouchStart = (e) => {
      if (e.target !== this.domElement) return;
      if (this.activeTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        this.activeTouchId = t.identifier;
        this.pointerActive = true;
        this.mouseFire = true;
        this._updateTouch(t);
      }
    };

    this._onTouchMove = (e) => {
      if (!this.pointerActive || this.activeTouchId === null) return;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === this.activeTouchId) {
          e.preventDefault();
          this._updateTouch(e.touches[i]);
          break;
        }
      }
    };

    this._onTouchEnd = (e) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === this.activeTouchId) {
          this.activeTouchId = null;
          this.pointerActive = false;
          this.mouseFire = false;
          break;
        }
      }
    };

    this._onBlur = () => {
      this.keys.clear();
      this.mouseFire = false;
      this.pointerActive = false;
      this.activeTouchId = null;
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('blur', this._onBlur);
    this.domElement.addEventListener('touchstart', this._onTouchStart, { passive: true });
    this.domElement.addEventListener('touchmove', this._onTouchMove, { passive: false });
    this.domElement.addEventListener('touchend', this._onTouchEnd);
    this.domElement.addEventListener('touchcancel', this._onTouchEnd);
  }

  _updateTouch(touch) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointerNdcX = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdcY = ((touch.clientY - rect.top) / rect.height) * 2 - 1;
  }

  getMoveVector() {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  isFiring(autoFire = false) {
    return (
      autoFire ||
      this.mouseFire ||
      this.keys.has('Space') ||
      this.keys.has('KeyJ') ||
      this.keys.has('KeyZ')
    );
  }

  consumeRocket() {
    if (this.rocketRequested) {
      this.rocketRequested = false;
      return true;
    }
    return false;
  }

  consumeUltimate() {
    if (this.ultimateRequested) {
      this.ultimateRequested = false;
      return true;
    }
    return false;
  }

  triggerUltimate() {
    this.ultimateRequested = true;
  }

  reset() {
    this.keys.clear();
    this.mouseFire = false;
    this.pointerActive = false;
    this.activeTouchId = null;
    this.ultimateRequested = false;
  }
}
