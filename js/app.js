const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');

function setStyle(element, property, value) {
	const text = String(value);
	if (element.style.getPropertyValue(property) !== text) element.style.setProperty(property, text);
}

function showCategory(container, category) {
	if (container.firstElementChild?.classList.contains(category)) return;
	const label = document.createElement('span');
	label.className = 'category ' + category;
	label.textContent = category[0].toUpperCase() + category.slice(1);
	container.replaceChildren(label);
}

function categoryRange({ min, max }) {
	if (min === 0) return 'Below ' + max;
	if (max === Infinity) return min + ' or above';
	return min + ' to under ' + max;
}

// Show the first and last valid entries at the form's 0.01 kg step.
function weightRange(min, maxExclusive) {
	function firstStepAtOrAbove(kg) {
		const step = Math.round(kg * 100);
		return step / 100 < kg ? step + 1 : step;
	}

	const first = firstStepAtOrAbove(min);
	const last = firstStepAtOrAbove(maxExclusive) - 1;
	if (first > last) return '-';
	if (first === last) return (first / 100).toFixed(2);
	return (first / 100).toFixed(2) + ' - ' + (last / 100).toFixed(2);
}

// Both standards share one linear axis. Only the category boundaries change.
const scaleMin = 10;
const scaleMax = 40;

function scalePosition(bmi) {
	const value = Math.max(scaleMin, Math.min(scaleMax, bmi));
	return 100 * (value - scaleMin) / (scaleMax - scaleMin);
}

function setupGlass(control) {
	let last, pull;
	return {
		hold() {
			last = pull = 0;
			control.classList.add('held');
		},
		stretch(travel) {
			if (!motion.matches) return;
			const delta = travel - last;
			if (!delta) return;
			last = travel;
			// Ease toward the latest direction by distance, independent of pointer event frequency.
			pull += (Math.sign(delta) - pull) * (1 - Math.exp(-4 * Math.abs(delta)));
			setStyle(control, '--pull', pull);
		},
		release() {
			control.classList.remove('held');
			control.style.removeProperty('--pull');
		}
	};
}

function setupSlider(field, unit) {
	const slider = document.getElementById(field.id + '-slider');
	const control = slider.parentElement;
	const track = slider.nextElementSibling;
	const glass = setupGlass(track);
	const dragThreshold = 24;
	let drag = null;
	let tickOffset = 0;

	function describeValue() {
		// Allow for the narrower decimal point when fitting a long measurement.
		const value = field.value;
		const digits = value.length - (value.includes('.') ? .5 : 0);
		setStyle(field, '--characters', digits || 4);
		const description = value ? value + ' ' + unit : 'Not set';
		if (slider.getAttribute('aria-valuetext') !== description) slider.setAttribute('aria-valuetext', description);
	}

	function adjust(tenths) {
		const current = field.valueAsNumber > 0 ? field.valueAsNumber : Number(field.defaultValue);
		// Add tenths without losing a hundredth entered by hand.
		const next = Math.max(1, Math.round(current * 100) + tenths * 10) / 100;
		if (next === field.valueAsNumber) return;
		field.value = next;
		field.dispatchEvent(new Event('input', { bubbles: true }));
	}

	function tick(time) {
		if (!drag?.speed) return;
		// Carry fractional steps between frames so the rate is independent of refresh rate.
		const elapsed = Math.max(0, Math.min(time - drag.lastTime, 100)) / 1000;
		drag.lastTime = time;
		drag.pending += drag.speed * elapsed;
		const steps = Math.trunc(drag.pending);
		if (steps) adjust(steps);
		drag.pending -= steps;
		if (drag.speed < 0 && field.valueAsNumber <= Number(field.min)) return;

		if (motion.matches) {
			drag.ticksPerSecond ??= Math.sign(drag.speed) * Math.sqrt(Math.abs(drag.speed));
			tickOffset = (tickOffset - drag.ticksPerSecond * elapsed) % 5;
			setStyle(track, '--tick-offset', tickOffset);
		}
		drag.frame = requestAnimationFrame(tick);
	}

	function stop() {
		if (!drag) return;
		cancelAnimationFrame(drag.frame);
		if (control.hasPointerCapture(drag.id)) control.releasePointerCapture(drag.id);
		drag = null;
		glass.release();
		track.style.removeProperty('--travel');
	}

	control.addEventListener('pointerdown', event => {
		if (event.button !== 0 || drag) return;
		event.preventDefault();
		slider.focus({ preventScroll: true, focusVisible: false });
		control.setPointerCapture(event.pointerId);
		drag = {
			id: event.pointerId,
			startX: event.clientX,
			radius: control.clientWidth / 2,
			pull: 0,
			speed: 0
		};
		glass.hold();
	});
	control.addEventListener('pointermove', event => {
		if (event.pointerId !== drag?.id) return;
		const dx = event.clientX - drag.startX;
		const pull = Math.max(-1, Math.min(1, dx / drag.radius));
		if (pull === drag.pull) return;
		drag.pull = pull;
		setStyle(track, '--travel', Math.tanh(.7 * pull));
		glass.stretch(pull);

		// The first 24px are neutral. Beyond them, pull controls the rate in tenths per second.
		const distance = Math.max(0, Math.abs(dx) - dragThreshold);
		const intensity = Math.min(1, distance / Math.max(1, drag.radius - dragThreshold));
		const direction = distance ? Math.sign(dx) : 0;
		if (direction !== Math.sign(drag.speed)) {
			cancelAnimationFrame(drag.frame);
			if (direction) {
				adjust(direction);
				drag.pending = 0;
				drag.lastTime = performance.now();
				drag.frame = requestAnimationFrame(tick);
			}
		}
		drag.speed = direction * (1 + 99 * intensity ** 3);
		drag.ticksPerSecond = null;
	});

	for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
		control.addEventListener(type, event => {
			if (event.pointerId === drag?.id) stop();
		});
	}
	// The native range handles keyboard and assistive technology adjustments.
	slider.addEventListener('input', () => {
		const direction = Math.sign(slider.valueAsNumber);
		slider.value = 0;
		if (!drag && direction) adjust(direction);
	});
	slider.addEventListener('blur', stop);
	window.addEventListener('blur', stop);
	document.addEventListener('visibilitychange', stop);
	field.form.addEventListener('reset', () => {
		stop();
		tickOffset = 0;
		track.style.removeProperty('--tick-offset');
		requestAnimationFrame(describeValue);
	});
	field.addEventListener('input', describeValue);
	describeValue();
}

// Let a pointer slide the selection between the two native radio buttons.
function setupScaleDrag(control) {
	const options = control.querySelectorAll('input');
	const glass = setupGlass(control);
	let startX, middle, segmentWidth;

	control.addEventListener('pointerdown', event => {
		if (!event.isPrimary || event.button !== 0) return;
		const bounds = control.getBoundingClientRect();
		startX = event.clientX;
		middle = bounds.left + bounds.width / 2;
		segmentWidth = options[0].parentElement.offsetWidth;
		control.setPointerCapture(event.pointerId);
		glass.hold();
	});
	control.addEventListener('pointermove', event => {
		if (!control.hasPointerCapture(event.pointerId)) return;
		if (!control.classList.contains('dragging')) {
			if (Math.abs(event.clientX - startX) < 4) return;
			control.classList.add('dragging');
		}
		const fraction = .5 + (event.clientX - middle) / segmentWidth;
		setStyle(control, '--drag', Math.min(1, Math.max(0, fraction)));
		glass.stretch((event.clientX - startX) / segmentWidth);
	});
	control.addEventListener('pointerup', event => {
		if (!control.hasPointerCapture(event.pointerId)) return;
		const choice = options[event.clientX < middle ? 0 : 1];
		choice.focus({ preventScroll: true, focusVisible: false });
		choice.click();
	});
	control.addEventListener('lostpointercapture', () => {
		glass.release();
		control.classList.remove('dragging');
		control.style.removeProperty('--drag');
	});
}

function setupCalculator(form) {
	const { weight, height } = form.elements;
	const output = document.querySelector('#bmi');
	const activeCategory = document.querySelector('#classification');
	const activeRange = document.querySelector('#range');
	const error = document.querySelector('#error');
	const scale = document.querySelector('#bmi-scale');
	const marker = document.querySelector('#marker');
	const scaleSwitch = document.querySelector('.switch');
	const segments = scale.querySelectorAll('.segment');
	const rows = Array.from(document.querySelectorAll('#results tbody tr'), row => {
		const [label, category, range] = row.cells;
		return { label, category, range };
	});
	let calculation;
	let selected;

	function updateScale() {
		const index = Number(form.elements.scale.value);
		if (index === selected) return;
		selected = index;
		rows.forEach(({ label }, index) => label.setAttribute('aria-current', index === selected));
		const { name, categories } = standards[selected];
		categories.forEach(({ min, max }, index) => {
			const segment = segments[index];
			setStyle(segment, 'flex-grow', Math.min(max, scaleMax) - Math.max(min, scaleMin));
			if (Number.isFinite(max) && segment.dataset.cutoff !== String(max)) segment.dataset.cutoff = max;
		});
		const ranges = categories.map(c => c.classification + ' ' + categoryRange(c).toLowerCase());
		scale.setAttribute('aria-label', name + ' BMI scale. ' + ranges.join(', ') + '.');
		updateReading();
	}

	function updateReading() {
		if (!calculation) return;

		const { classification } = calculation.results[selected];
		showCategory(activeCategory, classification);
		for (const segment of segments) {
			segment.classList.toggle('active', segment.classList.contains(classification));
		}
		const bounds = rows[selected].range.textContent;
		const unavailable = bounds === '-';
		const label = unavailable ? '' : bounds + ' kg';
		if (activeRange.parentElement.hidden !== unavailable) activeRange.parentElement.hidden = unavailable;
		if (activeRange.textContent !== label) activeRange.textContent = label;
	}

	function clearResult() {
		if (calculation === null) return;
		calculation = null;
		output.value = '-';
		output.style.removeProperty('--digits');
		activeCategory.replaceChildren();
		for (const segment of segments) segment.classList.remove('active');
		activeRange.textContent = '';
		activeRange.parentElement.hidden = true;
		for (const row of rows) {
			row.category.textContent = '-';
			row.range.textContent = '-';
			row.range.removeAttribute('title');
		}
		marker.hidden = true;
	}

	function displayBMI(value) {
		if (output.value === value) return;
		// Seven characters fit at full size. Only separate decimals that need extra room.
		const point = value.indexOf('.');
		const split = value.length > 7 && point >= 0 ? point + 2 : value.length;
		setStyle(output, '--digits', split);
		if (split >= value.length) {
			output.value = value;
			return;
		}

		// Keep one uninterrupted value for screen readers and the native output.
		const exact = document.createElement('span');
		exact.className = 'exact';
		exact.textContent = value;
		const formatted = document.createElement('span');
		formatted.setAttribute('aria-hidden', 'true');
		formatted.dataset.main = value.slice(0, split);
		formatted.dataset.extra = value.slice(split);
		formatted.style.setProperty('--places', value.length - split);
		output.replaceChildren(exact, formatted);
	}

	function updateResult() {
		const next = calculateBMI(weight.valueAsNumber, height.valueAsNumber);
		if (!next) {
			clearResult();
			const hideError = !weight.value || !height.value;
			if (error.hidden !== hideError) error.hidden = hideError;
			return;
		}

		displayBMI(formatBMI(next.bmi));
		setStyle(marker, '--marker-x', scalePosition(next.bmi) + 'cqi');
		const edge = next.bmi < scaleMin ? 'low' : next.bmi > scaleMax ? 'high' : '';
		if ((marker.dataset.edge || '') !== edge) marker.dataset.edge = edge;
		if (marker.hidden) marker.hidden = false;

		const heightChanged = calculation?.heightCm !== next.heightCm;
		const categoryChanged = calculation?.results[selected].classification !== next.results[selected].classification;
		next.results.forEach(({ classification, minWeight, maxWeightExclusive }, index) => {
			const { category, range } = rows[index];
			if (classification !== calculation?.results[index].classification) {
				showCategory(category, classification);
			}
			if (heightChanged) {
				const bounds = weightRange(minWeight, maxWeightExclusive);
				const title = minWeight + ' kg to under ' + maxWeightExclusive + ' kg';
				if (range.textContent !== bounds) range.textContent = bounds;
				if (range.title !== title) range.title = title;
			}
		});
		calculation = next;
		if (heightChanged || categoryChanged) updateReading();
		if (!error.hidden) error.hidden = true;
	}

	updateScale();
	updateResult();
	setupSlider(weight, 'kg');
	setupSlider(height, 'cm');
	weight.addEventListener('input', updateResult);
	height.addEventListener('input', updateResult);
	form.addEventListener('submit', event => event.preventDefault());
	form.addEventListener('reset', () => {
		// The browser restores the standard and measurements after the reset event.
		requestAnimationFrame(() => {
			updateScale();
			updateResult();
		});
		if (form.querySelector('button[type="reset"]').matches(':focus-visible')) {
			weight.focus({ preventScroll: true });
		}
	});
	setupScaleDrag(scaleSwitch);
	scaleSwitch.addEventListener('change', updateScale);

	// Keep the static example consistent if scripts load late or fail to load.
	for (const control of form.elements) control.disabled = false;
}

setupCalculator(document.querySelector('#bmi-form'));
