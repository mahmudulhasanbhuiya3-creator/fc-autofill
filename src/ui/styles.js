/**
 * Scoped Shadow DOM styles for the FC AutoFill Docked Top Toolbar.
 * - Pinned cleanly to top of viewport (never floats over form or blocks bottom Next buttons)
 * - High-contrast navy (#1c3b68) + emerald (#059669) SaaS styling harmonized with fc.bhata.gov.bd
 * - Touch-friendly 38px+ tap targets for Android tablets & desktop browsers
 */

export const PANEL_CSS = `
:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Bengali", sans-serif;
  color: #0f172a;
  font-size: 13px;
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.fc-hidden {
  display: none !important;
}

/* Docked Top Shell */
.fc-dock {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2147483646;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.18);
}

/* Collapsed mini tab on top-right */
.fc-collapsed-tab {
  position: fixed;
  top: 0;
  right: 16px;
  z-index: 2147483646;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 0 0 10px 10px;
  border: 1px solid rgba(255,255,255,0.18);
  border-top: none;
  background: linear-gradient(135deg, #1c3b68 0%, #0f294d 100%);
  color: #ffffff;
  font-weight: 700;
  font-size: 12.5px;
  box-shadow: 0 6px 18px rgba(15, 41, 77, 0.28);
  cursor: pointer;
}

.fc-collapsed-badge {
  background: #10b981;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
}

/* Main Top Toolbar Row */
.fc-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: linear-gradient(135deg, #1c3b68 0%, #152e52 100%);
  color: #ffffff;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}

.fc-bar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.fc-logo {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.16);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 12px;
  letter-spacing: 0.02em;
  flex-shrink: 0;
}

.fc-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.fc-brand-title {
  font-size: 13px;
  font-weight: 700;
  color: #ffffff;
  white-space: nowrap;
}

.fc-brand-sub {
  font-size: 10.5px;
  color: #cbd5e1;
  white-space: nowrap;
}

/* Center Action Controls: 1. Cardholder -> 2. Members -> Fill Step */
.fc-bar-actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  flex: 1;
  justify-content: center;
}

.fc-bar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.fc-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, transform 0.1s ease;
}

.fc-action-btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.22);
}

.fc-action-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.fc-action-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.fc-action-btn.done {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.65);
  color: #ecfdf5;
}

.fc-action-btn.active-drawer {
  background: #ffffff;
  color: #1c3b68;
  border-color: #ffffff;
}

.fc-fill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 38px;
  padding: 7px 16px;
  border-radius: 9px;
  border: 1px solid #34d399;
  background: #059669;
  color: #ffffff;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 2px 10px rgba(5, 150, 105, 0.35);
  transition: background 0.15s ease, transform 0.1s ease;
}

.fc-fill-btn:hover:not(:disabled) {
  background: #047857;
}

.fc-fill-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.fc-fill-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
  box-shadow: none;
}

.fc-icon-btn {
  min-width: 34px;
  height: 36px;
  padding: 0 9px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
}

.fc-icon-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.fc-icon-btn.active {
  background: #ffffff;
  color: #1c3b68;
}

.fc-icon-btn.fc-exit-btn {
  border-color: rgba(248, 113, 113, 0.45);
  background: rgba(239, 68, 68, 0.18);
  color: #fecaca;
}

.fc-icon-btn.fc-exit-btn:hover {
  background: #dc2626;
  border-color: #ef4444;
  color: #ffffff;
}

.fc-step-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 11px;
  font-weight: 800;
}

.fc-action-btn.done .fc-step-dot {
  background: #10b981;
  color: #ffffff;
}

/* Status / Toast Strip directly under bar */
.fc-status-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 14px;
  font-size: 12px;
  font-weight: 600;
  border-bottom: 1px solid #e2e8f0;
}

.fc-status-info {
  background: #eff6ff;
  color: #1e40af;
  border-bottom-color: #bfdbfe;
}

.fc-status-success {
  background: #ecfdf5;
  color: #065f46;
  border-bottom-color: #a7f3d0;
}

.fc-status-warn {
  background: #fffbeb;
  color: #92400e;
  border-bottom-color: #fde68a;
}

.fc-status-error {
  background: #fef2f2;
  color: #b91c1c;
  border-bottom-color: #fecaca;
}

.fc-status-close {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  padding: 0 4px;
  opacity: 0.7;
}

.fc-status-close:hover {
  opacity: 1;
}

/* Slide-down Drawer (Review or Settings) */
.fc-drawer {
  background: #f8fafc;
  border-bottom: 1px solid #cbd5e1;
  max-height: 68vh;
  overflow-y: auto;
  padding: 12px 14px;
}

.fc-drawer-inner {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.fc-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.fc-drawer-title {
  font-size: 13.5px;
  font-weight: 700;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 8px;
}

.fc-stat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fc-pill {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  padding: 2px 9px;
  font-size: 11px;
  font-weight: 700;
  color: #1e3a8a;
}

/* Cards inside Drawer */
.fc-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 10px;
}

.fc-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 11px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.fc-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.fc-card-title {
  font-weight: 700;
  font-size: 12.5px;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fc-badge {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}

.fc-badge-primary {
  background: #dbeafe;
  color: #1e40af;
}

.fc-badge-success {
  background: #d1fae5;
  color: #065f46;
}

.fc-badge-warn {
  background: #fef3c7;
  color: #92400e;
}

.fc-badge-muted {
  background: #f1f5f9;
  color: #475569;
}

/* Form Inputs inside Drawer */
.fc-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  padding-top: 6px;
  border-top: 1px solid #f1f5f9;
}

.fc-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.fc-field.full {
  grid-column: 1 / -1;
}

.fc-label {
  font-size: 10.5px;
  font-weight: 700;
  color: #475569;
}

.fc-input, .fc-select {
  width: 100%;
  min-height: 36px;
  padding: 6px 9px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12.5px;
  font-family: inherit;
}

.fc-input:focus, .fc-select:focus {
  outline: none;
  border-color: #1c3b68;
  box-shadow: 0 0 0 2px rgba(28, 59, 104, 0.14);
}

/* Two-Photo Upload Slots inside New Family Dropdown */
.fc-photo-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.fc-photo-grid.single {
  grid-template-columns: 1fr;
}

.fc-photo-grid.single .fc-photo-actions {
  flex-direction: row;
}

.fc-photo-slot {
  border: 1.5px dashed #cbd5e1;
  border-radius: 10px;
  padding: 8px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  min-width: 0;
  min-height: 92px;
  position: relative;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.fc-photo-slot:hover {
  border-color: #1c3b68;
  background: #f1f5f9;
}

.fc-photo-slot.has-img {
  border-style: solid;
  border-color: #10b981;
  background: #f0fdf4;
}

.fc-photo-actions {
  display: flex;
  flex-direction: column;
  gap: 5px;
  width: 100%;
}

.fc-photo-btn {
  width: 100%;
  min-height: 32px;
  padding: 5px 8px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}

.fc-photo-btn:hover:not(:disabled) {
  border-color: #1c3b68;
  background: #f1f5f9;
}

.fc-photo-btn-cam {
  background: #1c3b68;
  border-color: #1c3b68;
  color: #ffffff;
}

.fc-photo-btn-cam:hover:not(:disabled) {
  background: #142b4d;
  border-color: #142b4d;
}

.fc-photo-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

/* Student Yes/No Radio Row */
.fc-radio-group {
  display: flex;
  gap: 6px;
  align-items: center;
}

.fc-radio-pill {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 34px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  transition: all 0.12s ease;
}

.fc-radio-pill input[type="radio"] {
  margin: 0;
  accent-color: #1c3b68;
}

.fc-radio-pill.active {
  border-color: #1c3b68;
  background: #eff6ff;
  color: #1c3b68;
}

.fc-photo-label {
  font-size: 11px;
  font-weight: 700;
  color: #334155;
}

.fc-photo-sub {
  font-size: 10.5px;
  color: #64748b;
}

.fc-photo-thumb {
  width: 100%;
  height: 58px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
}

.fc-photo-clear {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  border: none;
  background: rgba(15, 23, 42, 0.72);
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.fc-drawer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid #e2e8f0;
}

.fc-btn-emerald {
  background: #059669;
  color: #ffffff;
  border-color: #059669;
}

.fc-btn-emerald:hover:not(:disabled) {
  background: #047857;
}

.fc-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.fc-input-wrap {
  display: flex;
  gap: 6px;
}

.fc-help {
  font-size: 11px;
  color: #64748b;
}

/* Buttons inside Drawer */
.fc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 34px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.fc-btn-primary {
  background: #1c3b68;
  color: #ffffff;
}

.fc-btn-primary:hover {
  background: #142b4d;
}

.fc-btn-outline {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #1e293b;
}

.fc-btn-outline:hover {
  background: #f1f5f9;
}

.fc-btn-danger-ghost {
  min-height: 26px;
  padding: 3px 8px;
  font-size: 11px;
  background: #fef2f2;
  color: #dc2626;
  border-color: #fecaca;
}

.fc-seg {
  display: inline-flex;
  background: #f1f5f9;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid #e2e8f0;
}

.fc-seg button {
  border: none;
  background: transparent;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 5px;
  cursor: pointer;
}

.fc-seg button.active {
  background: #ffffff;
  color: #1c3b68;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* Direct Step Triggers inside Review Drawer */
.fc-step-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fc-step-chip {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.fc-step-chip:hover:not(:disabled) {
  border-color: #1c3b68;
  background: #f1f5f9;
}

.fc-step-chip.current {
  border-color: #059669;
  background: #ecfdf5;
  color: #065f46;
}

.fc-step-chip:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Touch-friendly Crop + Rotate Modal */
.fc-crop-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: rgba(15, 23, 42, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
}

.fc-crop-modal {
  background: #ffffff;
  border-radius: 14px;
  max-width: 720px;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
}

.fc-crop-head, .fc-crop-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: #f8fafc;
  font-weight: 700;
  color: #0f172a;
}

.fc-crop-head {
  border-bottom: 1px solid #e2e8f0;
}

.fc-crop-foot {
  border-top: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.fc-crop-stage {
  background: #0f172a;
  padding: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 220px;
}

.fc-crop-wrap {
  position: relative;
  display: inline-block;
  line-height: 0;
  user-select: none;
  touch-action: none;
}

.fc-crop-canvas {
  display: block;
  border-radius: 4px;
}

.fc-crop-box {
  position: absolute;
  border: 2px solid #34d399;
  box-shadow: 0 0 0 9999px rgba(15, 23, 42, 0.52);
  cursor: move;
  touch-action: none;
}

.fc-crop-handle {
  position: absolute;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #10b981;
  border: 2.5px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  touch-action: none;
}

.fc-crop-handle.nw { top: -12px; left: -12px; cursor: nwse-resize; }
.fc-crop-handle.ne { top: -12px; right: -12px; cursor: nesw-resize; }
.fc-crop-handle.sw { bottom: -12px; left: -12px; cursor: nesw-resize; }
.fc-crop-handle.se { bottom: -12px; right: -12px; cursor: nwse-resize; }
`;
