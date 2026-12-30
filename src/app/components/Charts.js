/**
 * Small dependency-free SVG charts.
 *
 * LineChart / BarChart take:
 *   labels: [ '2026-10-01', … ]
 *   series: [ { key, label, color, data: [ numbers aligned to labels ] } ]
 *   format: value => string for axis + tooltip
 */
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';

const PALETTE = [ '#116dff', '#25b866', '#f5a623', '#6b46ff', '#e5484d', '#0ea5b7' ];

function niceMax( value ) {
	if ( value <= 0 ) {
		return 1;
	}
	const exp = Math.pow( 10, Math.floor( Math.log10( value ) ) );
	const f = value / exp;
	const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
	return nice * exp;
}

function shortLabel( label ) {
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec( label || '' );
	if ( ! match ) {
		return label;
	}
	const date = new Date( Number( match[ 1 ] ), Number( match[ 2 ] ) - 1, Number( match[ 3 ] ) );
	return date.toLocaleDateString( undefined, { month: 'short', day: 'numeric' } );
}

/**
 * Measure the chart container so the SVG's coordinate width matches its
 * rendered width — otherwise axis text scales up on wide cards.
 *
 * @param {Object}  ref   Container ref.
 * @param {boolean} ready Whether the container is rendered (re-measure when it appears).
 * @return {number} Width in px (600 before the first measurement).
 */
function useWidth( ref, ready ) {
	const [ width, setWidth ] = useState( 600 );

	useEffect( () => {
		const el = ref.current;
		if ( ! el || typeof window.ResizeObserver === 'undefined' ) {
			return undefined;
		}
		const update = () => el.clientWidth && setWidth( Math.round( el.clientWidth ) );
		update();
		const observer = new window.ResizeObserver( update );
		observer.observe( el );
		return () => observer.disconnect();
	}, [ ref, ready ] );

	return width;
}

function useChartGeometry( labels, series, height, stacked ) {
	return useMemo( () => {
		const totals = labels.map( ( _, i ) => series.reduce( ( sum, s ) => sum + ( Number( s.data[ i ] ) || 0 ), 0 ) );
		const peak = stacked ? Math.max( 0, ...totals ) : Math.max( 0, ...series.flatMap( ( s ) => s.data.map( Number ) ) );
		const max = niceMax( peak );
		return { max, ticks: [ 0, max / 2, max ], height };
	}, [ labels, series, height, stacked ] );
}

function Tooltip( { hover, labels, series, format, x } ) {
	if ( hover === null ) {
		return null;
	}

	return (
		<div className="kevlo-chart__tooltip" style={ { left: `${ x }%` } }>
			<strong>{ shortLabel( labels[ hover ] ) }</strong>
			{ series.map( ( s, i ) => (
				<span key={ s.key || i }>
					<i style={ { background: s.color || PALETTE[ i % PALETTE.length ] } } />
					{ s.label }: { format( s.data[ hover ] || 0 ) }
				</span>
			) ) }
		</div>
	);
}

function Legend( { series } ) {
	if ( series.length < 2 ) {
		return null;
	}
	return (
		<div className="kevlo-chart__legend">
			{ series.map( ( s, i ) => (
				<span key={ s.key || i }>
					<i style={ { background: s.color || PALETTE[ i % PALETTE.length ] } } />
					{ s.label }
				</span>
			) ) }
		</div>
	);
}

export function LineChart( { labels = [], series = [], height = 220, format = ( v ) => String( v ), area = true } ) {
	const [ hover, setHover ] = useState( null );
	const svg = useRef();
	const wrap = useRef();
	const { max, ticks } = useChartGeometry( labels, series, height, false );
	const width = useWidth( wrap, labels.length > 0 );
	const pad = { top: 10, right: 8, bottom: 22, left: 44 };
	const innerW = width - pad.left - pad.right;
	const innerH = height - pad.top - pad.bottom;
	const xAt = ( i ) => pad.left + ( labels.length > 1 ? ( i / ( labels.length - 1 ) ) * innerW : innerW / 2 );
	const yAt = ( v ) => pad.top + innerH - ( ( Number( v ) || 0 ) / max ) * innerH;
	const step = Math.max( 1, Math.ceil( labels.length / 6 ) );

	const onMove = ( event ) => {
		const rect = svg.current.getBoundingClientRect();
		const rel = ( ( event.clientX - rect.left ) / rect.width ) * width;
		const i = Math.round( ( ( rel - pad.left ) / innerW ) * ( labels.length - 1 ) );
		setHover( Math.max( 0, Math.min( labels.length - 1, i ) ) );
	};

	if ( ! labels.length ) {
		return <div className="kevlo-chart is-empty" style={ { height } } />;
	}

	return (
		<div className="kevlo-chart" ref={ wrap }>
			<svg ref={ svg } viewBox={ `0 0 ${ width } ${ height }` } preserveAspectRatio="none" onMouseMove={ onMove } onMouseLeave={ () => setHover( null ) } role="img">
				{ ticks.map( ( tick ) => (
					<g key={ tick }>
						<line x1={ pad.left } x2={ width - pad.right } y1={ yAt( tick ) } y2={ yAt( tick ) } className="kevlo-chart__grid" />
						<text x={ pad.left - 8 } y={ yAt( tick ) + 4 } textAnchor="end" className="kevlo-chart__axis">
							{ format( tick ) }
						</text>
					</g>
				) ) }
				{ labels.map( ( label, i ) =>
					i % step === 0 ? (
						<text key={ label } x={ xAt( i ) } y={ height - 6 } textAnchor="middle" className="kevlo-chart__axis">
							{ shortLabel( label ) }
						</text>
					) : null
				) }
				{ series.map( ( s, si ) => {
					const color = s.color || PALETTE[ si % PALETTE.length ];
					const points = s.data.map( ( v, i ) => `${ xAt( i ) },${ yAt( v ) }` ).join( ' ' );
					return (
						<g key={ s.key || si }>
							{ area && si === 0 && <polygon points={ `${ xAt( 0 ) },${ yAt( 0 ) } ${ points } ${ xAt( s.data.length - 1 ) },${ yAt( 0 ) }` } fill={ color } opacity="0.08" /> }
							<polyline points={ points } fill="none" stroke={ color } strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
						</g>
					);
				} ) }
				{ hover !== null && <line x1={ xAt( hover ) } x2={ xAt( hover ) } y1={ pad.top } y2={ pad.top + innerH } className="kevlo-chart__cursor" /> }
			</svg>
			<Tooltip hover={ hover } labels={ labels } series={ series } format={ format } x={ hover === null ? 0 : ( xAt( hover ) / width ) * 100 } />
			<Legend series={ series } />
		</div>
	);
}

export function BarChart( { labels = [], series = [], height = 220, format = ( v ) => String( v ), stacked = true } ) {
	const [ hover, setHover ] = useState( null );
	const wrap = useRef();
	const { max, ticks } = useChartGeometry( labels, series, height, stacked );
	const width = useWidth( wrap, labels.length > 0 );
	const pad = { top: 10, right: 8, bottom: 22, left: 44 };
	const innerW = width - pad.left - pad.right;
	const innerH = height - pad.top - pad.bottom;
	const band = innerW / Math.max( 1, labels.length );
	const barW = Math.max( 2, band * 0.62 );
	const yAt = ( v ) => pad.top + innerH - ( v / max ) * innerH;
	const step = Math.max( 1, Math.ceil( labels.length / 6 ) );

	if ( ! labels.length ) {
		return <div className="kevlo-chart is-empty" style={ { height } } />;
	}

	return (
		<div className="kevlo-chart" ref={ wrap }>
			<svg viewBox={ `0 0 ${ width } ${ height }` } preserveAspectRatio="none" onMouseLeave={ () => setHover( null ) } role="img">
				{ ticks.map( ( tick ) => (
					<g key={ tick }>
						<line x1={ pad.left } x2={ width - pad.right } y1={ yAt( tick ) } y2={ yAt( tick ) } className="kevlo-chart__grid" />
						<text x={ pad.left - 8 } y={ yAt( tick ) + 4 } textAnchor="end" className="kevlo-chart__axis">
							{ format( tick ) }
						</text>
					</g>
				) ) }
				{ labels.map( ( label, i ) => {
					const x = pad.left + i * band + ( band - barW ) / 2;
					let base = 0;
					return (
						<g key={ label } onMouseEnter={ () => setHover( i ) } opacity={ hover === null || hover === i ? 1 : 0.55 }>
							<rect x={ pad.left + i * band } y={ pad.top } width={ band } height={ innerH } fill="transparent" />
							{ series.map( ( s, si ) => {
								const v = Number( s.data[ i ] ) || 0;
								const w = stacked ? barW : barW / series.length;
								const bx = stacked ? x : x + si * w;
								const y0 = stacked ? base : 0;
								base += stacked ? v : 0;
								return <rect key={ s.key || si } x={ bx } width={ w } y={ yAt( y0 + v ) } height={ Math.max( 0, yAt( y0 ) - yAt( y0 + v ) ) } rx="2" fill={ s.color || PALETTE[ si % PALETTE.length ] } />;
							} ) }
							{ i % step === 0 && (
								<text x={ pad.left + i * band + band / 2 } y={ height - 6 } textAnchor="middle" className="kevlo-chart__axis">
									{ shortLabel( label ) }
								</text>
							) }
						</g>
					);
				} ) }
			</svg>
			<Tooltip hover={ hover } labels={ labels } series={ series } format={ format } x={ hover === null ? 0 : ( ( pad.left + hover * band + band / 2 ) / width ) * 100 } />
			<Legend series={ series } />
		</div>
	);
}

/** Tiny trend line for stat tiles. */
export function Sparkline( { data, color = '#116dff', height = 32 } ) {
	const max = Math.max( 1, ...data.map( Number ) );
	const points = data.map( ( v, i ) => `${ ( i / ( data.length - 1 ) ) * 100 },${ height - ( ( Number( v ) || 0 ) / max ) * ( height - 2 ) - 1 }` ).join( ' ' );

	return (
		<svg className="kevlo-sparkline" viewBox={ `0 0 100 ${ height }` } preserveAspectRatio="none" aria-hidden="true">
			<polyline points={ points } fill="none" stroke={ color } strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
		</svg>
	);
}

/**
 * Funnel: steps [{ label, value, sublabel }]. Each bar is sized against the
 * first step and shows the conversion from the previous one.
 */
export function Funnel( { steps, format = ( v ) => Number( v ).toLocaleString() } ) {
	const top = Math.max( 1, Number( steps[ 0 ]?.value ) || 0 );

	return (
		<div className="kevlo-funnel">
			{ steps.map( ( step, i ) => {
				const prev = i > 0 ? Number( steps[ i - 1 ].value ) || 0 : null;
				const rate = prev ? ( Number( step.value ) || 0 ) / prev : null;
				return (
					<div key={ step.label } className="kevlo-funnel__row">
						<div className="kevlo-funnel__label">
							<strong>{ step.label }</strong>
							{ step.sublabel && <small>{ step.sublabel }</small> }
						</div>
						<div className="kevlo-funnel__bar">
							<span style={ { width: `${ Math.max( 2, ( ( Number( step.value ) || 0 ) / top ) * 100 ) }%` } } />
						</div>
						<div className="kevlo-funnel__value">
							{ format( step.value ) }
							{ rate !== null && <small>{ ( rate * 100 ).toFixed( 1 ).replace( /\.0$/, '' ) }%</small> }
						</div>
					</div>
				);
			} ) }
		</div>
	);
}

/** Donut for share-of breakdowns (revenue by channel). segments: [{ label, value, color }] */
export function Donut( { segments, size = 140, format = ( v ) => String( v ), centerLabel } ) {
	const total = segments.reduce( ( sum, s ) => sum + ( Number( s.value ) || 0 ), 0 );
	const r = 52;
	const circumference = 2 * Math.PI * r;
	let offset = 0;

	return (
		<div className="kevlo-donut">
			<svg width={ size } height={ size } viewBox="0 0 140 140" role="img">
				<circle cx="70" cy="70" r={ r } fill="none" stroke="#eef0f6" strokeWidth="18" />
				{ total > 0 &&
					segments.map( ( s, i ) => {
						const len = ( ( Number( s.value ) || 0 ) / total ) * circumference;
						const el = (
							<circle
								key={ s.label }
								cx="70"
								cy="70"
								r={ r }
								fill="none"
								stroke={ s.color || PALETTE[ i % PALETTE.length ] }
								strokeWidth="18"
								strokeDasharray={ `${ len } ${ circumference - len }` }
								strokeDashoffset={ -offset }
								transform="rotate(-90 70 70)"
							/>
						);
						offset += len;
						return el;
					} ) }
				<text x="70" y="68" textAnchor="middle" className="kevlo-donut__total">
					{ format( total ) }
				</text>
				{ centerLabel && (
					<text x="70" y="86" textAnchor="middle" className="kevlo-donut__caption">
						{ centerLabel }
					</text>
				) }
			</svg>
			<ul className="kevlo-donut__legend">
				{ segments.map( ( s, i ) => (
					<li key={ s.label }>
						<i style={ { background: s.color || PALETTE[ i % PALETTE.length ] } } />
						<span>{ s.label }</span>
						<strong>{ format( s.value ) }</strong>
					</li>
				) ) }
			</ul>
		</div>
	);
}
