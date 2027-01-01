/**
 * Vue 2 + Vuetify 2 runtime bridge for fc.bhata.gov.bd.
 * Locates the live FamilyCard wizard Vue instance via `__vue__`,
 * provides bilingual (EN + BN) option matching, and reactive `$set` helpers.
 */

import { toEnglishDigits } from '../services/addressParser.js';

function isFamilyCardVm(vm) {
  return Boolean(
    vm &&
      typeof vm === 'object' &&
      vm.data &&
      typeof vm.activeTab !== 'undefined' &&
      Array.isArray(vm.familyMembers)
  );
}

/**
 * Walk DOM & Vue `$parent` chains to locate the active FamilyCard wizard component.
 */
export function findPortalVm() {
  // Fast path: start from elements carrying `data-family-card-tab`
  const tabEls = document.querySelectorAll('[data-family-card-tab]');
  for (const el of tabEls) {
    let cur = el.__vue__;
    let depth = 0;
    while (cur && depth < 15) {
      if (isFamilyCardVm(cur)) return cur;
      cur = cur.$parent;
      depth += 1;
    }
  }

  // Fallback: scan #app subtree
  const root = document.querySelector('#app') || document.body;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let node = walker.currentNode;
  let checked = 0;
  while (node && checked < 2500) {
    if (node.__vue__) {
      let cur = node.__vue__;
      let depth = 0;
      while (cur && depth < 12) {
        if (isFamilyCardVm(cur)) return cur;
        cur = cur.$parent;
        depth += 1;
      }
    }
    node = walker.nextNode();
    checked += 1;
  }

  return null;
}

export function getActivePortalTab() {
  const vm = findPortalVm();
  return vm ? Number(vm.activeTab) : null;
}

export function setReactive(vm, target, key, value) {
  if (!target) return false;
  if (vm && typeof vm.$set === 'function') {
    vm.$set(target, key, value);
  } else {
    target[key] = value;
  }
  return true;
}

function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function getOptionLabels(item) {
  if (item == null) return [];
  if (typeof item === 'string' || typeof item === 'number') {
    return [norm(item)];
  }
  const fields = [
    item.name_en,
    item.name_bn,
    item.value_en,
    item.value_bn,
    item.title_en,
    item.title_bn,
    item.bank_branch_name_en,
    item.bank_branch_name_bn,
    item.branch_name_en,
    item.branch_name_bn,
    item.label,
    item.text,
    item.value,
  ];
  return fields.filter((f) => f != null && String(f).trim() !== '').map(norm);
}

/**
 * Match a question/variable object against pattern rules (EN + BN).
 */
export function matchesQuestion(questionObj, rule) {
  const hay = getOptionLabels(questionObj).join(' | ');
  if (!hay) return false;

  if (rule.excludePatterns?.some((p) => hay.includes(norm(p)))) {
    return false;
  }
  if (rule.requirePatterns && !rule.requirePatterns.some((p) => hay.includes(norm(p)))) {
    return false;
  }
  if (rule.requireSubPatterns && !rule.requireSubPatterns.some((p) => hay.includes(norm(p)))) {
    return false;
  }
  return (rule.questionPatterns || []).some((p) => hay.includes(norm(p)));
}

/**
 * Find best matching item from a Vuetify `items` array using EN + BN patterns.
 * Prefers exact normalized label match first, then substring match (respecting exclusions).
 */
export function findOptionByPatterns(items, patterns = [], excludePatterns = []) {
  if (!Array.isArray(items) || items.length === 0 || patterns.length === 0) return null;

  const normPatterns = patterns.map(norm);
  const normExcludes = excludePatterns.map(norm);

  const isExcluded = (labels) =>
    normExcludes.length > 0 &&
    labels.some((lbl) => normExcludes.some((ex) => lbl.includes(ex)));

  // Pass 1: Exact label match
  for (const item of items) {
    const labels = getOptionLabels(item);
    if (isExcluded(labels)) continue;
    if (labels.some((lbl) => normPatterns.includes(lbl))) {
      return item;
    }
  }

  // Pass 2: Substring match
  for (const item of items) {
    const labels = getOptionLabels(item);
    if (isExcluded(labels)) continue;
    if (labels.some((lbl) => normPatterns.some((p) => lbl.includes(p)))) {
      return item;
    }
  }

  return null;
}

/**
 * Match a numeric count (e.g. 0, 1, 3) against a Vuetify `items` array
 * whose labels may be English ("3"), Bengali ("৩"), or range/capped ("5+").
 */
export function findNumericOption(items, count) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const target = String(Number(count) || 0);

  // Pass 1: Exact numeric match after converting Bengali digits to English
  for (const item of items) {
    const labels = getOptionLabels(item).map((l) => toEnglishDigits(l).trim());
    if (labels.some((l) => l === target)) {
      return item;
    }
  }

  // Pass 2: Standalone token match (e.g. "3 জন", "0 kg")
  const tokenRe = new RegExp(`(^|\\D)${target}(\\D|$)`);
  for (const item of items) {
    const labels = getOptionLabels(item).map((l) => toEnglishDigits(l));
    if (labels.some((l) => tokenRe.test(l))) {
      return item;
    }
  }

  // Pass 3: If count exceeds max option (e.g., "10+"), pick the highest numeric "+" option
  let fallbackPlus = null;
  let maxPlus = -1;
  for (const item of items) {
    const labels = getOptionLabels(item).map((l) => toEnglishDigits(l));
    for (const l of labels) {
      const m = l.match(/(\d+)\s*\+/);
      if (m && Number(count) >= Number(m[1]) && Number(m[1]) > maxPlus) {
        maxPlus = Number(m[1]);
        fallbackPlus = item;
      }
    }
  }
  return fallbackPlus;
}

/**
 * Trigger Vue $nextTick + gentle DOM input/change events ONLY on plain text inputs/textareas
 * inside the visible tab. Explicitly skips Vuetify v-select / v-autocomplete / v-combobox /
 * radios / checkboxes whose inner <input> has value="" and would wipe out selected dropdowns.
 */
export function syncDomEvents(vm, tabKey) {
  const fire = () => {
    const container =
      document.querySelector(`[data-family-card-tab="${tabKey}"]`) || document.body;
    const inputs = container.querySelectorAll('input:not([disabled]), textarea:not([disabled])');
    inputs.forEach((el) => {
      if (el.type === 'file' || el.type === 'hidden' || el.type === 'radio' || el.type === 'checkbox') {
        return;
      }
      if (el.readOnly) return;
      if (el.closest('.v-select, .v-autocomplete, .v-combobox, .v-input--selection-controls')) {
        return;
      }
      if (!el.value) return;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  if (vm && typeof vm.$nextTick === 'function') {
    vm.$nextTick(fire);
  } else {
    setTimeout(fire, 30);
  }
}
