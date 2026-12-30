import classnames from 'classnames';

export function Spinner( { label, block = false, size = 20 } ) {
	return (
		<div className={ classnames( 'kevlo-spinner', { 'is-block': block } ) } role="status">
			<span className="kevlo-spinner__ring" style={ { width: size, height: size } } />
			{ label && <span className="kevlo-spinner__label">{ label }</span> }
		</div>
	);
}

/** Grey shimmer placeholder. */
export function Skeleton( { width = '100%', height = 12, radius = 6, style } ) {
	return <span className="kevlo-skeleton" style={ { width, height, borderRadius: radius, ...style } } />;
}
