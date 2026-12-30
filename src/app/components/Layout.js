import classnames from 'classnames';

import { Icon } from './Icon';

/**
 * Page header: title, optional subtitle, back link and actions on the right.
 */
export function PageHeader( { title, subtitle, back, actions, children } ) {
	return (
		<header className="kevlo-page-header">
			<div className="kevlo-page-header__main">
				{ back && (
					<button type="button" className="kevlo-page-header__back" onClick={ back.onClick } aria-label={ back.label }>
						<Icon name="chevronLeft" />
						<span>{ back.label }</span>
					</button>
				) }
				<h1 className="kevlo-page-header__title">{ title }</h1>
				{ subtitle && <p className="kevlo-page-header__subtitle">{ subtitle }</p> }
				{ children }
			</div>
			{ actions && <div className="kevlo-page-header__actions">{ actions }</div> }
		</header>
	);
}

/** Content container with consistent page padding. */
export function Page( { children, wide = false, className } ) {
	return <div className={ classnames( 'kevlo-page', { 'is-wide': wide }, className ) }>{ children }</div>;
}

/** White rounded card. */
export function Card( { title, subtitle, actions, children, padded = true, className, footer } ) {
	return (
		<section className={ classnames( 'kevlo-card', { 'is-padded': padded }, className ) }>
			{ ( title || actions ) && (
				<div className="kevlo-card__header">
					<div>
						{ title && <h2 className="kevlo-card__title">{ title }</h2> }
						{ subtitle && <p className="kevlo-card__subtitle">{ subtitle }</p> }
					</div>
					{ actions && <div className="kevlo-card__actions">{ actions }</div> }
				</div>
			) }
			<div className="kevlo-card__body">{ children }</div>
			{ footer && <div className="kevlo-card__footer">{ footer }</div> }
		</section>
	);
}

/** Responsive grid. columns = number of columns at desktop width. */
export function Grid( { columns = 3, gap = 16, children, className } ) {
	return (
		<div className={ classnames( 'kevlo-grid', className ) } style={ { '--kevlo-cols': columns, '--kevlo-gap': `${ gap }px` } }>
			{ children }
		</div>
	);
}

/** Horizontal flex row. */
export function Row( { gap = 8, align = 'center', justify = 'flex-start', wrap = false, children, className } ) {
	return (
		<div className={ classnames( 'kevlo-row', className ) } style={ { gap, alignItems: align, justifyContent: justify, flexWrap: wrap ? 'wrap' : 'nowrap' } }>
			{ children }
		</div>
	);
}

/** Empty state with an icon, title, explanation and an optional action. */
export function EmptyState( { icon = 'sparkle', title, children, action } ) {
	return (
		<div className="kevlo-empty-state">
			<div className="kevlo-empty-state__icon">
				<Icon name={ icon } size={ 28 } />
			</div>
			<h3>{ title }</h3>
			{ children && <p>{ children }</p> }
			{ action && <div className="kevlo-empty-state__action">{ action }</div> }
		</div>
	);
}

/** Small grey help text, optionally with an info icon. */
export function Help( { children, icon = false } ) {
	return (
		<p className="kevlo-help">
			{ icon && <Icon name="info" size={ 14 } /> }
			{ children }
		</p>
	);
}

/** Callout box: info | success | warning | error. */
export function Callout( { tone = 'info', title, children, action } ) {
	const icon = { info: 'info', success: 'check', warning: 'alert', error: 'alert' }[ tone ];

	return (
		<div className={ `kevlo-callout is-${ tone }` } role={ tone === 'error' ? 'alert' : undefined }>
			<Icon name={ icon } />
			<div className="kevlo-callout__body">
				{ title && <strong>{ title }</strong> }
				{ children && <div>{ children }</div> }
			</div>
			{ action }
		</div>
	);
}
