import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import vm from 'node:vm';

const scriptDir = new URL('../public/js/', import.meta.url);
const scripts = readdirSync(scriptDir).filter(name => /^0[1-7]-/.test(name)).sort();

function setup(compact = false) {
 const elements = new Map();
 const listeners = {};
 let resize;
 const media = {matches: compact, addEventListener(type, fn) { resize = fn; }};
 const doc = {
  activeElement: null,
  querySelector(selector) {
   if (!elements.has(selector)) elements.set(selector, element());
   return elements.get(selector);
  },
  querySelectorAll() { return []; },
  addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }
 };
 function element() {
  const classes = new Set();
  return {
   innerHTML: '', textContent: '', dataset: {}, style: {}, inert: false,
   isConnected: true, tabIndex: 0,
   classList: {
    add: name => classes.add(name),
    remove: name => classes.delete(name),
    contains: name => classes.has(name),
    toggle(name, value) { if (value) classes.add(name); else classes.delete(name); }
   },
   addEventListener() {}, setAttribute() {}, removeAttribute() {},
   querySelectorAll() { return []; }, querySelector() { return null; },
   matches() { return false; }, getClientRects() { return [{}]; },
   focus() { doc.activeElement = this; }
  };
 }
 doc.documentElement = element();
 const stored = new Map();
 const context = vm.createContext({
  document: doc,
  window: {addEventListener() {}, matchMedia: () => media},
  localStorage: {getItem: key => stored.get(key) || null, setItem: (key, value) => stored.set(key, value)},
  setTimeout: () => 0, setInterval: () => 0, clearTimeout() {},
  console, Date, Math, confirm: () => true
 });
 for (const file of scripts) vm.runInContext(readFileSync(new URL(file, scriptDir), 'utf8'), context, {filename:file});
 const run = code => vm.runInContext(code, context);
 run('startWelcomeDemo()');
 function key(key, shiftKey = false) {
  const event = {key, shiftKey, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }};
  for (const fn of listeners.keydown) fn(event);
  return event;
 }
 return {
  run, doc, element, key,
  get: selector => doc.querySelector(selector),
  html: () => doc.querySelector('#view').innerHTML,
  resize: compact => { media.matches = compact; resize(); }
 };
}

test('the responsive stylesheet loads after the reference stylesheet', () => {
 const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
 assert.ok(html.includes('href="css/responsive.css"'));
 assert.ok(html.indexOf('href="css/bloom.css"') < html.indexOf('href="css/responsive.css"'));
 assert.match(html, /id="modal" tabindex="-1"/);
});

test('desktop Overview preserves upcoming goals and the independent left column', () => {
 const c = setup();
 const html = c.html();
 assert.match(html, /overview-desktop-order/);
 assert.ok(html.indexOf('Your upcoming goals') < html.indexOf("Today's focus"));
 assert.ok(html.indexOf("Today's focus") < html.indexOf('Course progress'));
 assert.ok(html.indexOf('Course progress') < html.indexOf('Review timeline'));
 assert.ok(html.indexOf('Review timeline') < html.indexOf("What's ahead"));
});

test('on compact widths Overview reorders the same sections without losing any of the seven days', () => {
 const c = setup();
 c.resize(true);
 const html = c.html();
 assert.match(html, /overview-mobile-order/);
 assert.ok(html.indexOf('Your upcoming goals') < html.indexOf("Today's focus"));
 assert.ok(html.indexOf("Today's focus") < html.indexOf("What's ahead"));
 assert.ok(html.indexOf("What's ahead") < html.indexOf('Course progress'));
 assert.ok(html.indexOf('Course progress') < html.indexOf('Review timeline'));
 assert.equal((html.match(/class="ahead-day"/g) || []).length, 7);
 c.resize(false);
 assert.match(c.html(), /overview-desktop-order/);
});

test('calendar retains both a six-row month grid and seven-day mobile week', () => {
 const c = setup(true);
 c.run('setPage("calendar")');
 const html = c.html();
 assert.match(html, /data-mobile-view="week"/);
 assert.equal((html.match(/class="cal-cell /g) || []).length, 42);
 assert.equal((html.match(/class="mobile-week-cell /g) || []).length, 7);
 c.run('mobileCalendarView="month";render()');
 assert.match(c.html(), /data-mobile-view="month"/);
 assert.match(c.html(), /data-cal-view="month" aria-pressed="true"/);
});

test('More exposes the remaining workspace pages in a dialog', () => {
 const c = setup(true);
 c.run('mobileMore()');
 const html = c.get('#modal').innerHTML;
 for (const destination of ['assessments','grades','settings']) {
  assert.ok(html.includes(`data-mobile-destination="${destination}"`));
 }
 assert.equal(c.run('modalIsOpen()'), true);
});

test('modal blocks background interaction, loops Tab and restores trigger focus on Escape', () => {
 const c = setup();
 const trigger = c.element();
 trigger.focus();
 const close = c.element(), input = c.element(), submit = c.element();
 const hidden = c.element();
 hidden.getClientRects = () => [];
 const modal = c.get('#modal');
 modal.querySelector = () => close;
 modal.querySelectorAll = () => [close, input, hidden, submit];
 c.run('openModal("Test", "<input>")');
 assert.equal(c.doc.activeElement, close);
 for (const selector of ['#workspaceApp', '#welcomeGate', '#mobileNav']) {
  assert.equal(c.get(selector).inert, true);
 }
 assert.equal(c.doc.documentElement.classList.contains('modal-open'), true);
 assert.equal(c.key('Tab', true).defaultPrevented, true);
 assert.equal(c.doc.activeElement, submit);
 assert.equal(c.key('Tab').defaultPrevented, true);
 assert.equal(c.doc.activeElement, close);
 input.focus();
 assert.equal(c.key('Tab').defaultPrevented, false);
 assert.equal(c.key('Escape').defaultPrevented, true);
 assert.equal(c.doc.activeElement, trigger);
 assert.equal(c.run('modalIsOpen()'), false);
 assert.equal(c.get('#workspaceApp').inert, false);
 assert.equal(c.get('#welcomeGate').inert, false);
 assert.equal(c.get('#mobileNav').inert, false);
 assert.equal(c.doc.documentElement.classList.contains('modal-open'), false);
});

test('replacing an open dialog retains the original trigger and skips disconnected triggers', () => {
 const c = setup();
 const trigger = c.element(), close = c.element();
 trigger.focus();
 c.get('#modal').querySelector = () => close;
 c.run('openModal("More", "Menu");openModal("Account", "Details");closeModal()');
 assert.equal(c.doc.activeElement, trigger);
 c.run('openModal("More", "Menu")');
 trigger.isConnected = false;
 c.run('closeModal()');
 assert.notEqual(c.doc.activeElement, trigger);
});

test('Escape closes a dialog before cancelling a pending calendar move', () => {
 const c = setup();
 c.run('setPage("calendar");globalThis.cancelled=0;calendarMoveTopic=()=>true;cancelCalendarMove=()=>cancelled++');
 c.run('openModal("Daily limit", "Edit limits")');
 c.key('Escape');
 assert.equal(c.run('cancelled'), 0);
 assert.equal(c.run('modalIsOpen()'), false);
 c.key('Escape');
 assert.equal(c.run('cancelled'), 1);
});

test('learning and review wording stays consistent across the dashboard and dialogs', () => {
 const c = setup();
 assert.match(c.html(), /Daily study limit/);
 assert.match(c.html(), /\+ Record learning/);
 const before = c.run('JSON.stringify(state)');
 c.run('learningChooser()');
 assert.match(c.get('#modal').innerHTML, /Learned a new topic/);
 assert.match(c.get('#modal').innerHTML, /Regular reviews follow your course strategy/);
 c.run('closeModal();firstLearn()');
 assert.match(c.get('#modal').innerHTML, /Record learning/);
 assert.match(c.get('#modal').innerHTML, /Save learning/);
 c.run('closeModal();setPage("calendar")');
 assert.match(c.html(), /Daily study limit/);
 c.run('setPage("settings")');
 assert.match(c.html(), /maximum, not a daily goal/);
 assert.match(c.html(), /Set a daily time budget \(optional\)/);
 assert.equal(c.run('JSON.stringify(state)'), before);
});
