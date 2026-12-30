import classnames from 'classnames';

import { Icon } from './Icon';
import { Skeleton } from './Spinner';
import { Sparkline } from './Charts';

/**
 * KPI tile: label, big value, optional change vs previous period and sparkline.
 *
 * change: ratio, e.g. 0.12 for +12%. invert=true when lower is better
 * (unsubscribe rate).
 */
export function StatCard( { label, value, hint, change, invert = false, icon, trend, loading = false, onClick } ) {
	const positive = change > 0;
	const good = invert ? ! positive : positive;
	const Tag = onClick ? 'button' : 'div';

	return (
		<Tag type={ onClick ? 'button' : undefined } className={ classnames( 'kevlo-stat', { 'is-clickable': !! onClick } ) } onClick={ onClick }>
			<div className="kevlo-stat__top">
				<span className="kevlo-stat__label">{ label }</span>
				{ icon && (
					<span className="kevlo-stat__icon">
						<Icon name={ icon } size={ 16 } />
					</span>
				) }
			</div>
			<div className="kevlo-stat__value">{ loading ? <Skeleton width="60%" height={ 26 } /> : value }</div>
			<div className="kevlo-stat__bottom">
				{ typeof change === 'number' && Number.isFinite( change ) && change !== 0 && (
					<span className={ classnames( 'kevlo-stat__change', good ? 'is-good' : 'is-bad' ) }>
						{ positive ? '▲' : '▼' } { Math.abs( change * 100 ).toFixed( 1 ).replace( /\.0$/, '' ) }%
					</span>
				) }
				{ hint && <span className="kevlo-stat__hint">{ hint }</span> }
			</div>
			{ trend && trend.length > 1 && <Sparkline data={ trend } /> }
		</Tag>
	);
}

/** Inline label/value pairs, e.g. on a contact profile. */
export function DefinitionList( { items } ) {
	return (
		<dl className="kevlo-dl">
			{ items.filter( Boolean ).map( ( item ) => (
				<div key={ item.label } className="kevlo-dl__row">
					<dt>{ item.label }</dt>
					<dd>{ item.value ?? '—' }</dd>
				</div>
			) ) }
		</dl>
	);
}

/** Horizontal progress bar with label. */
export function Meter( { value, max = 1, label, tone = 'blue' } ) {
	const pct = max > 0 ? Math.min( 100, Math.max( 0, ( value / max ) * 100 ) ) : 0;

	return (
		<div className="kevlo-meter">
			{ label && <span className="kevlo-meter__label">{ label }</span> }
			<span className={ `kevlo-meter__track is-${ tone }` }>
				<span className="kevlo-meter__fill" style={ { width: `${ pct }%` } } />
			</span>
		</div>
	);
}
