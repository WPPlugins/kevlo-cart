/**
 * Building blocks for Kevlo Checkout's settings: a section with its
 * explanation on the left, Pro's parts (or their previews with "Unlock with Pro"), a
 * colour field, and the save bar that appears when something has changed.
 */
import { useEffect } from '@wordpress/element';
import { applyFilters } from '@wordpress/hooks';
import { __, sprintf } from '@wordpress/i18n';

import { Button, Icon } from '../../../app/components';
import { upgradeUrl } from '../../../app/pro';
import '../../savebar.scss';

/**
 * One settings section: what it's for on the left, the settings on the right.
 *
 * @param {Object}  props
 * @param {string}  props.title    Title.
 * @param {string}  props.desc     One or two lines on what it does.
 * @param {string}  props.id       Anchor.
 * @param {Element} props.children Settings.
 */
export function Section( { title, desc, id, action, children } ) {
	return (
		<section className="kco-section" id={ id }>
			<div className="kco-section__about">
				<h2>{ title }</h2>
				{ desc && <p>{ desc }</p> }
				{ action && <div className="kco-section__action">{ action }</div> }
			</div>
			<div className="kco-section__card">{ children }</div>
		</section>
	);
}

/**
 * A Pro feature's preview: example settings, greyed out and not usable,
 * with "Unlock with Pro". The link says which feature prompted the click.
 *
 * @param {Object}  props
 * @param {string}  props.feature  Feature id for the link (utm_content).
 * @param {Element} props.children The example settings (inert).
 */
export function ProLock( { feature, children } ) {
	return (
		<div className="kco-lock">
			<div className="kco-lock__content" aria-hidden="true" inert="">
				{ children }
			</div>
			<div className="kco-lock__cta">
				<Button variant="primary" href={ upgradeUrl( 'checkout-' + feature ) } target="_blank" rel="noopener noreferrer" icon={ <Icon name="sparkle" size={ 16 } /> }>
					{ __( 'Unlock with Pro', 'kevlo' ) }
				</Button>
				<span>{ __( 'Part of Kevlo Checkout Pro.', 'kevlo' ) }</span>
			</div>
		</div>
	);
}

/**
 * A part of the screen that Kevlo Checkout Pro supplies. Kevlo Checkout
 * has no code for it: Pro registers the part with the filter
 * "kevloCheckout.{name}". Without Pro, the preview (if any) shows instead.
 *
 * @param {Object}  props
 * @param {string}  props.name     Part name.
 * @param {Element} props.preview  Without Pro: example settings, shown greyed out with "Unlock with Pro".
 * @param {Element} props.fallback Without Pro: shown as it is (when there's no preview).
 * @param {string}  props.feature  Feature id for the upgrade link (default: name).
 */
export function ProPart( { name, preview = null, fallback = null, feature, ...props } ) {
	const Part = applyFilters( 'kevloCheckout.' + name, null );
	if ( Part ) {
		return <Part { ...props } />;
	}
	return preview ? <ProLock feature={ feature || name }>{ preview }</ProLock> : fallback;
}

/**
 * Whether Kevlo Checkout Pro supplies a part.
 *
 * @param {string} name Part name.
 * @return {boolean} Supplied.
 */
export const hasProPart = ( name ) => !! applyFilters( 'kevloCheckout.' + name, null );

/** Does nothing: for the inputs in a preview. */
export const noop = () => {};

/**
 * A colour with a picker, the hex value and a reset to the default.
 *
 * @param {Object}   props
 * @param {string}   props.label    Label.
 * @param {string}   props.value    #rrggbb.
 * @param {string}   props.fallback Default colour.
 * @param {Function} props.onChange Called with the new colour.
 */
export function ColorField( { label, value, fallback, onChange } ) {
	return (
		<label className="kco-color">
			<span className="kco-color__label">{ label }</span>
			<span className="kco-color__row">
				<input type="color" value={ value } onChange={ ( e ) => onChange( e.target.value ) } aria-label={ label } />
				<input
					type="text"
					className="kevlo-input kco-color__hex"
					value={ value }
					maxLength={ 7 }
					onChange={ ( e ) => onChange( e.target.value ) }
					aria-label={ sprintf( /* translators: %s: colour name. */ __( '%s (hex)', 'kevlo' ), label ) }
				/>
				{ fallback && value.toLowerCase() !== fallback.toLowerCase() && (
					<button type="button" className="kco-color__reset" onClick={ () => onChange( fallback ) }>
						{ __( 'Reset', 'kevlo' ) }
					</button>
				) }
			</span>
		</label>
	);
}

/**
 * A choice between a few options, as buttons.
 *
 * @param {Object}   props
 * @param {Array}    props.options  [ { value, label, help } ].
 * @param {string}   props.value    Current value.
 * @param {Function} props.onChange Called with the value.
 * @param {string}   props.label    Group label.
 */
export function Choice( { options, value, onChange, label } ) {
	return (
		<div className="kco-choice" role="radiogroup" aria-label={ label }>
			{ options.map( ( option ) => (
				<button
					key={ option.value }
					type="button"
					role="radio"
					aria-checked={ value === option.value }
					className={ value === option.value ? 'is-active' : '' }
					onClick={ () => onChange( option.value ) }
				>
					<strong>{ option.label }</strong>
					{ option.help && <span>{ option.help }</span> }
				</button>
			) ) }
		</div>
	);
}

/**
 * The bar at the bottom of the screen while there are unsaved changes, and a
 * warning if the page is closed before saving.
 *
 * @param {Object}   props
 * @param {boolean}  props.dirty     Unsaved changes.
 * @param {boolean}  props.busy      Saving.
 * @param {Function} props.onSave    Save.
 * @param {Function} props.onDiscard Undo the changes.
 */
export function SaveBar( { dirty, busy, onSave, onDiscard } ) {
	useEffect( () => {
		if ( ! dirty ) {
			return undefined;
		}
		const warn = ( e ) => {
			e.preventDefault();
			e.returnValue = '';
		};
		window.addEventListener( 'beforeunload', warn );
		return () => window.removeEventListener( 'beforeunload', warn );
	}, [ dirty ] );

	return (
		<div className={ `kco-savebar${ dirty ? ' is-visible' : '' }` } role="region" aria-label={ __( 'Unsaved changes', 'kevlo' ) } aria-hidden={ ! dirty }>
			<div className="kco-savebar__inner">
				<span className="kco-savebar__text">
					<span className="kco-savebar__dot" aria-hidden="true" />
					{ __( 'You have unsaved changes', 'kevlo' ) }
				</span>
				<span className="kco-savebar__actions">
					<Button variant="ghost" onClick={ onDiscard } disabled={ busy } tabIndex={ dirty ? 0 : -1 }>
						{ __( 'Discard', 'kevlo' ) }
					</Button>
					<Button variant="primary" busy={ busy } onClick={ onSave } tabIndex={ dirty ? 0 : -1 }>
						{ __( 'Save changes', 'kevlo' ) }
					</Button>
				</span>
			</div>
		</div>
	);
}
