import './StatusStepper.css';

/**
 * Horizontal progress stepper. `steps` is an ordered array of status labels;
 * `currentStep` is the index of the active step (-1 = none reached).
 */
export default function StatusStepper({ steps, currentStep }) {
  return (
    <div className="stepper">
      {steps.map((step, i) => (
        <div key={step} className="stepper__item">
          <div className="stepper__node-row">
            <div className={`stepper__node ${i <= currentStep ? 'stepper__node--done' : ''}`}>
              {i < currentStep ? '✓' : i + 1}
            </div>
            {i < steps.length - 1 && (
              <div className={`stepper__line ${i < currentStep ? 'stepper__line--done' : ''}`} />
            )}
          </div>
          <div className={`stepper__label ${i <= currentStep ? 'stepper__label--active' : ''}`}>
            {step}
          </div>
        </div>
      ))}
    </div>
  );
}
