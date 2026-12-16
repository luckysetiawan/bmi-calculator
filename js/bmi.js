const normalMinimum = 18.5;

function standard(name, overweight, obesity) {
	return {
		name,
		categories: [
			{ min: 0, max: normalMinimum, classification: 'underweight' },
			{ min: normalMinimum, max: overweight, classification: 'normal' },
			{ min: overweight, max: obesity, classification: 'overweight' },
			{ min: obesity, max: Infinity, classification: 'obese' }
		]
	};
}

const standards = [standard('WHO', 25, 30), standard('Asia-Pacific', 23, 25)];

function isMeasurement(value) {
	return Number.isFinite(value) && value > 0 && Math.round(value * 100) / 100 === value;
}

// A weight drag can produce many readings at the same height. Keep just that height.
let cachedHeightSquared, cachedRanges;
function normalWeightRanges(heightSquared) {
	if (heightSquared !== cachedHeightSquared) {
		cachedRanges = standards.map(({ categories }) => {
			const normal = categories.find(category => category.classification === 'normal');
			return {
				minWeight: (normal.min * heightSquared) / 1e8,
				maxWeightExclusive: (normal.max * heightSquared) / 1e8
			};
		});
		cachedHeightSquared = heightSquared;
	}
	return cachedRanges;
}

function calculateBMI(weightKg, heightCm) {
	if (!isMeasurement(weightKg) || !isMeasurement(heightCm)) return null;

	// Keep the form's hundredths as integers until the final division. In metres,
	// height is heightUnits / 10,000, so BMI = weightUnits * 1,000,000 / heightUnits².
	const weightUnits = Math.round(weightKg * 100);
	const heightUnits = Math.round(heightCm * 100);
	const heightSquared = heightUnits ** 2;
	const numerator = weightUnits * 1e6;
	if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(heightSquared)) return null;

	const bmi = numerator / heightSquared;
	const ranges = normalWeightRanges(heightSquared);
	const results = standards.map(({ name, categories }, index) => {
		const { classification } = categories.find(({ min, max }) => min <= bmi && bmi < max);
		return { name, classification, ...ranges[index] };
	});
	return { bmi, heightCm, results };
}

// Only add digits when rounding would put the displayed BMI in a different category.
function formatBMI(bmi) {
	const nextCutoff = Math.min(
		...standards.map(({ categories }) => categories.find(({ max }) => bmi < max).max)
	);
	for (let digits = 1; digits <= 15; digits++) {
		const scale = 10 ** digits;
		const rounded = Math.round(bmi * scale) / scale;
		if (rounded > 0 && rounded < nextCutoff) return rounded.toFixed(digits);
	}
	return String(bmi);
}
