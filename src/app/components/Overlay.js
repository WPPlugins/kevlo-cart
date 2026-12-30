import classnames from 'classnames';
import { createPortal, useEffect, useLayoutEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { Button, IconButton } from './Button';
import { Icon } from './Icon';

function usePortalRoot() {
	const [ root ] = useState( () => {
		let el = document.getElementById( 'kevlo-portal' );
		if ( ! el ) {
			el = document.createElement( 'div' );
			el.id = 'kevlo-portal';
			el.className = 'kevlo-root';
			document.body.appendChild( el );
		}
		return el;
	} );
	return root;
}

function useEscape( onClose, active ) {
	useEffect( () => {
		if ( ! active ) {
			return undefined;
		}
		const handler = ( event ) => event.key === 'Escape' && onClose?.();
		document.addEventListener( 'keydown', handler );
		return () => document.removeEventListener( 'keydown', handler );
	}, [ onClose, active ] );
}

/**
 * Centered modal dialog. size: sm | md | lg | xl.
 */
export function Modal( { open, onClose, title, subtitle, children, footer, size = 'md' } ) {
	const root = usePortalRoot();
	const panel = useRef();

	useEscape( onClose, open );

	useEffect( () => {
		if ( open && panel.current ) {
			const focusable = panel.current.querySelector( 'input, select, textarea, button:not(.kevlo-modal__close)' );
			focusable?.focus();
		}
	}, [ open ] );

	if ( ! open ) {
		return null;
	}

	return createPortal(
		<div className="kevlo-modal">
			<div className="kevlo-modal__backdrop" onClick={ onClose } aria-hidden="true" />
			<div ref={ panel } className={ `kevlo-modal__panel is-${ size }` } role="dialog" aria-modal="true" aria-label={ title }>
				<header className="kevlo-modal__header">
					<div>
						<h2>{ title }</h2>
						{ subtitle && <p>{ subtitle }</p> }
					</div>
					<IconButton className="kevlo-modal__close" label={ __( 'Close', 'kevlo' ) } icon={ <Icon name="close" /> } onClick={ onClose } />
				</header>
				<div className="kevlo-modal__body">{ children }</div>
				{ footer && <footer className="kevlo-modal__footer">{ footer }</footer> }
			</div>
		</div>,
		root
	);
}

/** Slide-in panel from the right — used for step settings and detail views. */
export function Drawer( { open, onClose, title, subtitle, children, footer, width = 440 } ) {
	const root = usePortalRoot();

	useEscape( onClose, open );

	if ( ! open ) {
		return null;
	}

	return createPortal(
		<div className="kevlo-drawer">
			<div className="kevlo-drawer__backdrop" onClick={ onClose } aria-hidden="true" />
			<aside className="kevlo-drawer__panel" style={ { width } } role="dialog" aria-modal="true" aria-label={ title }>
				<header className="kevlo-drawer__header">
					<div>
						<h2>{ title }</h2>
						{ subtitle && <p>{ subtitle }</p> }
					</div>
					<IconButton label={ __( 'Close', 'kevlo' ) } icon={ <Icon name="close" /> } onClick={ onClose } />
				</header>
				<div className="kevlo-drawer__body">{ children }</div>
				{ footer && <footer className="kevlo-drawer__footer">{ footer }</footer> }
			</aside>
		</div>,
		root
	);
}

/** Yes/no confirmation. tone="danger" for destructive actions. */
export function ConfirmDialog( { open, title, children, confirmLabel, cancelLabel, tone = 'primary', busy, onConfirm, onCancel } ) {
	return (
		<Modal
			open={ open }
			onClose={ onCancel }
			title={ title }
			size="sm"
			footer={
				<>
					<Button variant="ghost" onClick={ onCancel }>
						{ cancelLabel || __( 'Cancel', 'kevlo' ) }
					</Button>
					<Button variant={ tone === 'danger' ? 'danger' : 'primary' } busy={ busy } onClick={ onConfirm }>
						{ confirmLabel || __( 'Confirm', 'kevlo' ) }
					</Button>
				</>
			}
		>
			{ children }
		</Modal>
	);
}

/**
 * Dropdown menu anchored to a trigger.
 *
 * items: [{ label, icon, onClick, href, tone: 'danger', disabled, divider }]
 */
export function DropdownMenu( { trigger, items, align = 'right' } ) {
	const [ open, setOpen ] = useState( false );
	const [ position, setPosition ] = useState( null );
	const wrap = useRef();
	const menu = useRef();
	const root = usePortalRoot();

	useEffect( () => {
		if ( ! open ) {
			return undefined;
		}
		const inside = ( node ) => wrap.current?.contains( node ) || menu.current?.contains( node );
		const close = ( event ) => ! inside( event.target ) && setOpen( false );
		// The menu is fixed to the viewport, so it can't follow a scrolling
		// table; close it instead (but not when the menu itself scrolls, or
		// when something else scrolls and the trigger stays put, e.g. the
		// tail end of a smooth scroll that brought the trigger into view).
		const start = wrap.current?.getBoundingClientRect();
		const scroll = ( event ) => {
			if ( menu.current?.contains( event.target ) ) {
				return;
			}
			const now = wrap.current?.getBoundingClientRect();
			if ( ! start || ! now || Math.abs( now.top - start.top ) > 2 || Math.abs( now.left - start.left ) > 2 ) {
				setOpen( false );
			}
		};
		document.addEventListener( 'mousedown', close );
		window.addEventListener( 'scroll', scroll, true );
		window.addEventListener( 'resize', scroll );
		return () => {
			document.removeEventListener( 'mousedown', close );
			window.removeEventListener( 'scroll', scroll, true );
			window.removeEventListener( 'resize', scroll );
		};
	}, [ open ] );

	// Rendered in the portal so tables and cards with overflow can't clip it.
	// Opens below the trigger, or above when there isn't room below.
	useLayoutEffect( () => {
		if ( ! open || ! wrap.current || ! menu.current ) {
			setPosition( null );
			return;
		}
		const anchor = wrap.current.getBoundingClientRect();
		const height = menu.current.offsetHeight;
		const below = window.innerHeight - anchor.bottom - 8;
		const top = below >= height || anchor.top < height + 8 ? anchor.bottom + 4 : anchor.top - height - 4;
		setPosition( {
			top: Math.max( 8, top ),
			...( align === 'left' ? { left: anchor.left } : { right: document.documentElement.clientWidth - anchor.right } ),
		} );
	}, [ open, align ] );

	useEscape( () => setOpen( false ), open );

	return (
		<div className="kevlo-dropdown" ref={ wrap }>
			{ trigger( { open, toggle: () => setOpen( ( value ) => ! value ) } ) }
			{ open && createPortal(
				<div
					ref={ menu }
					className={ `kevlo-dropdown__menu is-${ align }` }
					role="menu"
					style={ position ? { position: 'fixed', ...position } : { position: 'fixed', visibility: 'hidden', top: 0, left: 0, right: 'auto' } }
				>
					{ items.filter( Boolean ).map( ( item, index ) =>
						item.divider ? (
							<hr key={ `d${ index }` } />
						) : (
							<button
								key={ item.label }
								type="button"
								role="menuitem"
								disabled={ item.disabled }
								className={ classnames( { 'is-danger': item.tone === 'danger' } ) }
								onClick={ () => {
									setOpen( false );
									if ( item.href ) {
										window.location.href = item.href;
									} else {
										item.onClick?.();
									}
								} }
							>
								{ item.icon && <Icon name={ item.icon } size={ 16 } /> }
								{ item.label }
							</button>
						)
					) }
				</div>,
				root
			) }
		</div>
	);
}

/** Hover/focus tooltip. */
export function Tooltip( { text, children } ) {
	return (
		<span className="kevlo-tooltip" tabIndex={ 0 }>
			{ children }
			<span className="kevlo-tooltip__bubble" role="tooltip">
				{ text }
			</span>
		</span>
	);
}

/** Underline tabs. tabs: [{ id, label, count }] */
export function Tabs( { tabs, active, onChange } ) {
	return (
		<div className="kevlo-tabs" role="tablist">
			{ tabs.map( ( tab ) => (
				<button
					key={ tab.id }
					type="button"
					role="tab"
					aria-selected={ active === tab.id }
					className={ classnames( 'kevlo-tabs__tab', { 'is-active': active === tab.id } ) }
					onClick={ () => onChange( tab.id ) }
				>
					{ tab.label }
					{ tab.count !== undefined && <span className="kevlo-tabs__count">{ tab.count }</span> }
				</button>
			) ) }
		</div>
	);
}

/** Segmented control for small option sets (date ranges, channel filters). */
export function Segmented( { options, value, onChange } ) {
	return (
		<div className="kevlo-segmented" role="radiogroup">
			{ options.map( ( option ) => (
				<button
					key={ option.value }
					type="button"
					role="radio"
					aria-checked={ value === option.value }
					className={ classnames( { 'is-active': value === option.value } ) }
					title={ option.title }
					onClick={ () => onChange( option.value ) }
				>
					{ option.label }
				</button>
			) ) }
		</div>
	);
}
