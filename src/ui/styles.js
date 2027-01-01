/**
 * Scoped Shadow DOM styles for the FC AutoFill floating overlay.
 * Touch-friendly (40px+ tap targets), high-contrast, modern SaaS aesthetic
 * harmonized with fc.bhata.gov.bd (#1c3b68 navy primary).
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

.fc-fab {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 2147483646;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.18);
  background: linear-gradient(135deg, #1c3b68 0%, #0f294d 100%);
  color: #ffffff;
  font-weight: 700;
  font-size: 13px;
  box-shadow: 0 10px 28px rgba(15, 41, 77, 0.35);
  cursor: pointer;
  touch-action: none;
  user-select: none;
}

.fc-fab:active {
  transform: scale(0.97);
}

.fc-fab-badge {
  background: #10b981;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}

.fc-panel {
  position: fixed;
  top: 16px;
  right: 16px;
  width: 372px;
  max-width: calc(100vw - 20px);
  max-height: calc(100vh - 32px);
  z-index: 2147483646;
  display: flex;
  flex-direction: column;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 16px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);
  overflow: hidden;
}

.fc-hidden {
  display: none !important;
}

/* Header */
.fc-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 14px;
  background: linear-gradient(135deg, #1c3b68 0%, #152e52 100%);
  color: #ffffff;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.fc-header:active {
  cursor: grabbing;
}

.fc-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.fc-logo {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: rgba(255,255,255,0.16);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 12px;
  flex-shrink: 0;
}

.fc-title-wrap {
  min-width: 0;
}

.fc-title {
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.fc-subtitle {
  font-size: 11px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.fc-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.fc-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.1);
  color: #ffffff;
  font-size: 15px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.fc-icon-btn:hover {
  background: rgba(255,255,255,0.2);
}

/* Stats Strip */
.fc-stats-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 14px;
  background: #eef2ff;
  border-bottom: 1px solid #dbeafe;
  font-size: 11.5px;
  font-weight: 600;
  color: #1e3a8a;
}

.fc-stat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.fc-pill {
  background: #ffffff;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 11px;
  color: #1e3a8a;
}

/* Tabs */
.fc-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 8px 10px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
}

.fc-tab {
  border: 1px solid transparent;
  background: transparent;
  color: #475569;
  font-weight: 600;
  font-size: 12px;
  padding: 8px 6px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.fc-tab:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.fc-tab.active {
  background: #1c3b68;
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(28, 59, 104, 0.22);
}

/* Body */
.fc-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Cards */
.fc-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
}

.fc-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.fc-card-title {
  font-weight: 700;
  font-size: 12.5px;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 6px;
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

.fc-badge-muted {
  background: #f1f5f9;
  color: #475569;
}

/* Segmented controls */
.fc-seg-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.fc-seg {
  display: inline-flex;
  background: #f1f5f9;
  padding: 2px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.fc-seg button {
  border: none;
  background: transparent;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: 6px;
  cursor: pointer;
}

.fc-seg button.active {
  background: #ffffff;
  color: #1c3b68;
  box-shadow: 0 1px 2px rgba(0,0,0,0.08);
}

/* Capture Grid */
.fc-capture-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.fc-slot {
  border: 1.5px dashed #cbd5e1;
  border-radius: 10px;
  padding: 8px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: center;
  text-align: center;
}

.fc-slot.has-img {
  border-style: solid;
  border-color: #10b981;
  background: #f0fdf4;
}

.fc-slot-label {
  font-size: 11px;
  font-weight: 700;
  color: #334155;
}

.fc-thumb {
  width: 100%;
  height: 54px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
}

.fc-slot-btns {
  display: flex;
  gap: 4px;
  width: 100%;
}

.fc-slot-btn {
  flex: 1;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 11px;
  font-weight: 600;
  padding: 6px 4px;
  border-radius: 7px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.fc-slot-btn:hover {
  background: #f1f5f9;
}

/* Buttons */
.fc-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  min-height: 38px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.fc-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.fc-btn-primary {
  background: #1c3b68;
  color: #ffffff;
}

.fc-btn-primary:hover:not(:disabled) {
  background: #142b4d;
}

.fc-btn-emerald {
  background: #059669;
  color: #ffffff;
}

.fc-btn-emerald:hover:not(:disabled) {
  background: #047857;
}

.fc-btn-outline {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #1e293b;
}

.fc-btn-outline:hover:not(:disabled) {
  background: #f1f5f9;
}

.fc-btn-danger-ghost {
  width: auto;
  min-height: 26px;
  padding: 3px 8px;
  font-size: 11px;
  background: #fef2f2;
  color: #dc2626;
  border-color: #fecaca;
}

.fc-btn-sm {
  min-height: 32px;
  padding: 5px 10px;
  font-size: 11.5px;
}

/* Inputs */
.fc-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  padding-top: 4px;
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
  min-height: 34px;
  padding: 6px 9px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font-size: 12px;
  font-family: inherit;
}

.fc-input:focus, .fc-select:focus {
  outline: none;
  border-color: #1c3b68;
  box-shadow: 0 0 0 2px rgba(28, 59, 104, 0.14);
}

/* Step Grid */
.fc-step-banner {
  background: linear-gradient(135deg, #ecfdf5 0%, #f0fdf4 100%);
  border: 1px solid #a7f3d0;
  border-radius: 12px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fc-step-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.fc-step-btn {
  text-align: left;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #1e293b;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fc-step-btn:hover:not(:disabled) {
  border-color: #1c3b68;
  background: #f8fafc;
}

.fc-step-btn.current {
  border-color: #059669;
  background: #ecfdf5;
}

.fc-step-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.fc-step-num {
  font-size: 10px;
  font-weight: 800;
  color: #64748b;
  text-transform: uppercase;
}

.fc-step-name {
  font-size: 12px;
  font-weight: 700;
  color: #0f172a;
}

/* Toast / Alerts */
.fc-toast {
  padding: 8px 11px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 600;
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.fc-toast-info {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e40af;
}

.fc-toast-success {
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
}

.fc-toast-error {
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
}

.fc-row-actions {
  display: flex;
  gap: 8px;
}

.fc-help {
  font-size: 11px;
  color: #64748b;
}

.fc-input-wrap {
  display: flex;
  gap: 6px;
}
`;
