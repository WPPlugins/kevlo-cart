import classnames from 'classnames';
import { useId } from '@wordpress/element';

/**
 * Labelled form field wrapper. Children receive the generated id via render
 * prop, or pass `id` yourself.
 */
export function Field( { label, help, error, required, children, className, inline = false } ) {
	const id = useId();

	return (
		<div className={ classnames( 'kevlo-field', { 'is-inline': inline, 'has-error': !! error }, className ) }>
			{ label && (
				<label className="kevlo-field__label" htmlFor={ id }>
					{ label }
					{ required && <span className="kevlo-field__required">*</span> }
				</label>
			) }
			<div className="kevlo-field__control">{ typeof children === 'function' ? children( id ) : children }</div>
			{ error ? <p className="kevlo-field__error">{ error }</p> : help && <p className="kevlo-field__help">{ help }</p> }
		</div>
	);
}

export function TextInput( { value, onChange, className, ...rest } ) {
	return (
		<input
			type="text"
			className={ classnames( 'kevlo-input', className ) }
			value={ value ?? '' }
			onChange={ ( event ) => onChange?.( event.target.value, event ) }
			{ ...rest }
		/>
	);
}

export function NumberInput( { value, onChange, min, max, step = 1, prefix, suffix, className, ...rest } ) {
	return (
		<div className={ classnames( 'kevlo-input-affix', className ) }>
			{ prefix && <span className="kevlo-input-affix__text">{ prefix }</span> }
			<input
				type="number"
				className="kevlo-input"
				value={ value ?? '' }
				min={ min }
				max={ max }
				step={ step }
				onChange={ ( event ) => onChange?.( event.target.value === '' ? '' : Number( event.target.value ), event ) }
				{ ...rest }
			/>
			{ suffix && <span className="kevlo-input-affix__text">{ suffix }</span> }
		</div>
	);
}

export function TextArea( { value, onChange, rows = 4, className, ...rest } ) {
	return (
		<textarea
			className={ classnames( 'kevlo-input', 'kevlo-textarea', className ) }
			value={ value ?? '' }
			rows={ rows }
			onChange={ ( event ) => onChange?.( event.target.value, event ) }
			{ ...rest }
		/>
	);
}

/**
 * Native select. options: [{ value, label, disabled }] or { value: label }.
 * Groups: [{ label, options: [...] }].
 */
export function Select( { value, onChange, options, placeholder, className, ...rest } ) {
	const list = Array.isArray( options ) ? options : Object.entries( options || {} ).map( ( [ v, l ] ) => ( { value: v, label: l } ) );

	return (
		<select
			className={ classnames( 'kevlo-input', 'kevlo-select', className ) }
			value={ value ?? '' }
			onChange={ ( event ) => onChange?.( event.target.value, event ) }
			{ ...rest }
		>
			{ placeholder !== undefined && <option value="">{ placeholder }</option> }
			{ list.map( ( option ) =>
				option.options ? (
					<optgroup key={ option.label } label={ option.label }>
						{ option.options.map( ( child ) => (
							<option key={ child.value } value={ child.value } disabled={ child.disabled }>
								{ child.label }
							</option>
						) ) }
					</optgroup>
				) : (
					<option key={ option.value } value={ option.value } disabled={ option.disabled }>
						{ option.label }
					</option>
				)
			) }
		</select>
	);
}

/** iOS-style switch. */
export function Toggle( { checked, onChange, label, disabled, help } ) {
	return (
		<label className={ classnames( 'kevlo-toggle-field', { 'is-disabled': disabled } ) }>
			<span className="kevlo-switch">
				<input type="checkbox" checked={ !! checked } disabled={ disabled } onChange={ ( event ) => onChange?.( event.target.checked ) } />
				<span className="kevlo-switch__track" />
			</span>
			{ ( label || help ) && (
				<span className="kevlo-toggle-field__text">
					{ label && <span>{ label }</span> }
					{ help && <small>{ help }</small> }
				</span>
			) }
		</label>
	);
}

export function Checkbox( { checked, onChange, label, disabled, indeterminate } ) {
	return (
		<label className={ classnames( 'kevlo-checkbox', { 'is-disabled': disabled } ) }>
			<input
				type="checkbox"
				checked={ !! checked }
				disabled={ disabled }
				ref={ ( el ) => {
					if ( el ) {
						el.indeterminate = !! indeterminate;
					}
				} }
				onChange={ ( event ) => onChange?.( event.target.checked ) }
			/>
			{ label && <span>{ label }</span> }
		</label>
	);
}

/**
 * Large selectable cards — good for "choose one" decisions that need an
 * explanation each (e.g. re-enrollment policy).
 *
 * options: [{ value, title, description, icon }]
 */
export function ChoiceCards( { value, onChange, options, columns = 1 } ) {
	return (
		<div className="kevlo-choice-cards" style={ { '--kevlo-cols': columns } } role="radiogroup">
			{ options.map( ( option ) => (
				<button
					key={ option.value }
					type="button"
					role="radio"
					aria-checked={ value === option.value }
					className={ classnames( 'kevlo-choice-card', { 'is-selected': value === option.value } ) }
					onClick={ () => onChange( option.value ) }
				>
					<span className="kevlo-choice-card__radio" />
					<span className="kevlo-choice-card__text">
						<strong>{ option.title }</strong>
						{ option.description && <span>{ option.description }</span> }
					</span>
				</button>
			) ) }
		</div>
	);
}

/** Search box with icon. */
export function SearchInput( { value, onChange, placeholder, className } ) {
	return (
		<div className={ classnames( 'kevlo-search-input', className ) }>
			<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
				<path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
			</svg>
			<input type="search" value={ value ?? '' } placeholder={ placeholder } onChange={ ( event ) => onChange( event.target.value ) } />
		</div>
	);
}
