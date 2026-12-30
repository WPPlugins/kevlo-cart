/**
 * Analytics → Kevlo: the numbers from every Kevlo plugin on the site, one
 * section per plugin. Sections can be dragged into any order, and "Add
 * stats" picks which numbers show. Both are saved for each person.
 *
 * Served by whichever Kevlo plugin hosts the page (KEVLO_Overview), from
 * window.kevloApp.overview.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import classnames from 'classnames';

import config from '../../config';
import { Button, Checkbox, DateRangeControl, EmptyState, Icon, IconButton, LoadError, Modal, Page, PageHeader, Skeleton, StatCard, useDateRange } from '../../components';
import { money, number, percent } from '../../utils/format';
import { OverviewSwitches, overviewRequest as request } from './Switches';


const overview = config.overview || {};

function format( value, kind ) {
	if ( value === null || value === undefined ) {
		return '–';
	}
	if ( kind === 'money' ) {
		return money( value );
	}
	if ( kind === 'percent' ) {
		return percent( value );
	}
	return number( value );
}

/** Whether a tile shows, given this person's choices. */
function shown( tile, prefs ) {
	const choice = prefs.tiles?.[ tile.key ];
	return typeof choice === 'boolean' ? choice : tile.default;
}

/** Sections in this person's order; new sections keep their place after theirs. */
function ordered( sections, order ) {
	const rank = new Map( ( order || [] ).map( ( id, i ) => [ id, i ] ) );
	return [ ...sections ].sort( ( a, b ) => ( rank.has( a.id ) ? rank.get( a.id ) : 1000 ) - ( rank.has( b.id ) ? rank.get( b.id ) : 1000 ) );
}

function change( tile ) {
	if ( tile.snapshot || ! tile.previous || tile.value === tile.previous ) {
		return undefined;
	}
	return ( tile.value - tile.previous ) / tile.previous;
}

function hint( tile, live ) {
	if ( tile.snapshot ) {
		return __( 'Right now', 'kevlo' );
	}
	if ( live && tile.today !== null && tile.today !== undefined ) {
		/* translators: 1: today's value, 2: yesterday's value. */
		return sprintf( __( '%1$s today · %2$s yesterday', 'kevlo' ), format( tile.today, tile.format ), format( tile.yesterday, tile.format ) );
	}
	return '';
}

function Tile( { tile, live } ) {
	return (
		<div className="kevlo-overview__tile" title={ tile.help }>
			<StatCard
				label={ tile.label }
				value={ format( tile.value, tile.format ) }
				change={ change( tile ) }
				invert={ tile.lowerIsBetter }
				hint={ hint( tile, live ) }
				trend={ tile.series }
			/>
		</div>
	);
}

function Section( { section, prefs, live, index, count, onMove, drag } ) {
	const tiles = section.tiles.filter( ( tile ) => shown( tile, prefs ) );

	return (
		<section
			className={ classnames( 'kevlo-overview__section', { 'is-dragging': drag.dragging === section.id, 'is-over': drag.over === section.id } ) }
			draggable={ drag.armed === section.id }
			onDragStart={ ( event ) => drag.start( event, section.id ) }
			onDragEnd={ drag.end }
			onDragOver={ ( event ) => drag.overSection( event, section.id ) }
			onDrop={ ( event ) => drag.drop( event, section.id ) }
			aria-label={ section.name }
		>
			<header className="kevlo-overview__head">
				<button
					type="button"
					className="kevlo-overview__grip"
					aria-label={ sprintf( /* translators: %s: section name. */ __( 'Drag to move %s', 'kevlo' ), section.name ) }
					onMouseDown={ () => drag.arm( section.id ) }
					onTouchStart={ () => drag.arm( section.id ) }
					onMouseUp={ () => drag.arm( null ) }
				>
					<Icon name="grip" size={ 16 } />
				</button>
				<h2 className="kevlo-overview__title">{ section.name }</h2>
				<div className="kevlo-overview__moves">
					<IconButton icon={ <Icon name="chevronUp" size={ 16 } /> } label={ sprintf( /* translators: %s: section name. */ __( 'Move %s up', 'kevlo' ), section.name ) } disabled={ index === 0 } onClick={ () => onMove( section.id, -1 ) } />
					<IconButton icon={ <Icon name="chevronDown" size={ 16 } /> } label={ sprintf( /* translators: %s: section name. */ __( 'Move %s down', 'kevlo' ), section.name ) } disabled={ index === count - 1 } onClick={ () => onMove( section.id, 1 ) } />
				</div>
				{ section.link && (
					<a className="kevlo-overview__link" href={ section.link }>
						{ __( 'See reports', 'kevlo' ) } <Icon name="chevronRight" size={ 14 } />
					</a>
				) }
			</header>
			{ tiles.length ? (
				<div className="kevlo-overview__tiles">
					{ tiles.map( ( tile ) => (
						<Tile key={ tile.key } tile={ tile } live={ live } />
					) ) }
				</div>
			) : (
				<p className="kevlo-overview__none">{ __( 'No stats picked for this section. Use "Add stats" to choose some.', 'kevlo' ) }</p>
			) }
		</section>
	);
}

function AddStats( { open, onClose, sections, prefs, onSave } ) {
	const [ draft, setDraft ] = useState( {} );
	const [ busy, setBusy ] = useState( false );

	useEffect( () => {
		if ( open ) {
			setDraft( { ...( prefs.tiles || {} ) } );
		}
	}, [ open, prefs.tiles ] );

	const save = async () => {
		setBusy( true );
		try {
			await onSave( { tiles: draft } );
			onClose();
		} finally {
			setBusy( false );
		}
	};

	return (
		<Modal
			open={ open }
			onClose={ onClose }
			title={ __( 'Add stats', 'kevlo' ) }
			subtitle={ __( 'Pick the numbers you want to see. Only you see your choices.', 'kevlo' ) }
			size="lg"
			footer={
				<>
					<Button onClick={ onClose }>{ __( 'Cancel', 'kevlo' ) }</Button>
					<Button variant="primary" busy={ busy } onClick={ save }>
						{ __( 'Save', 'kevlo' ) }
					</Button>
				</>
			}
		>
			<div className="kevlo-overview__picker">
				{ sections.map( ( section ) => (
					<fieldset key={ section.id } className="kevlo-overview__group">
						<legend>{ section.name }</legend>
						{ section.tiles.map( ( tile ) => (
							<div key={ tile.key } className="kevlo-overview__pick">
								<Checkbox
									checked={ shown( tile, { tiles: draft } ) }
									onChange={ ( checked ) => setDraft( { ...draft, [ tile.key ]: checked } ) }
									label={ tile.label }
								/>
								{ tile.help && <small>{ tile.help }</small> }
							</div>
						) ) }
					</fieldset>
				) ) }
			</div>
		</Modal>
	);
}

function useDrag( order, onReorder ) {
	const [ armed, setArmed ] = useState( null );
	const [ dragging, setDragging ] = useState( null );
	const [ over, setOver ] = useState( null );

	return {
		armed,
		dragging,
		over,
		arm: setArmed,
		start( event, id ) {
			if ( armed !== id ) {
				event.preventDefault();
				return;
			}
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData( 'text/plain', id );
			setDragging( id );
		},
		end() {
			setArmed( null );
			setDragging( null );
			setOver( null );
		},
		overSection( event, id ) {
			if ( ! dragging ) {
				return;
			}
			event.preventDefault();
			if ( over !== id ) {
				setOver( id );
			}
		},
		drop( event, id ) {
			event.preventDefault();
			if ( dragging && dragging !== id ) {
				const next = order.filter( ( x ) => x !== dragging );
				next.splice( next.indexOf( id ) + ( order.indexOf( dragging ) < order.indexOf( id ) ? 1 : 0 ), 0, dragging );
				onReorder( next );
			}
			setArmed( null );
			setDragging( null );
			setOver( null );
		},
	};
}

export default function Overview() {
	const { range, setRange } = useDateRange( '30' );
	const [ data, setData ] = useState( null );
	const [ error, setError ] = useState( null );
	const [ loading, setLoading ] = useState( true );
	const [ prefs, setPrefs ] = useState( { order: [], tiles: {} } );
	const [ picking, setPicking ] = useState( () => window.location.hash === '#add-stats' );
	const [ options, setOptions ] = useState( false );
	const [ updated, setUpdated ] = useState( null );
	const live = useRef( true );

	const load = useCallback( () => {
		setLoading( true );
		setError( null );
		request( '/report', { query: { from: range.from, to: range.to } } )
			.then( ( result ) => {
				if ( ! live.current ) {
					return;
				}
				setData( result );
				setPrefs( result.prefs );
				setUpdated( new Date() );
			} )
			.catch( ( err ) => live.current && setError( err ) )
			.finally( () => live.current && setLoading( false ) );
	}, [ range.from, range.to ] );

	useEffect( () => {
		live.current = true;
		load();
		return () => {
			live.current = false;
		};
	}, [ load ] );

	const sections = useMemo( () => ordered( data?.sections || [], prefs.order ), [ data, prefs.order ] );
	const order = sections.map( ( s ) => s.id );

	const savePrefs = async ( changes ) => {
		const next = { ...prefs, ...changes };
		setPrefs( next );
		const saved = await request( '/prefs', { method: 'POST', data: next } );
		setPrefs( saved );
	};

	const reorder = ( next ) => savePrefs( { order: next } ).catch( setError );
	const move = ( id, by ) => {
		const next = [ ...order ];
		const at = next.indexOf( id );
		next.splice( at, 1 );
		next.splice( at + by, 0, id );
		reorder( next );
	};
	const drag = useDrag( order, reorder );

	const actions = (
		<>
			<DateRangeControl value={ range } onChange={ setRange } />
			<Button icon={ <Icon name="plus" size={ 14 } /> } onClick={ () => setPicking( true ) } disabled={ ! data }>
				{ __( 'Add stats', 'kevlo' ) }
			</Button>
			{ overview.canManage && <IconButton icon={ <Icon name="settings" size={ 16 } /> } label={ __( 'Page options', 'kevlo' ) } onClick={ () => setOptions( true ) } /> }
		</>
	);

	return (
		<Page wide className="kevlo-overview">
			<PageHeader
				title={ __( 'Kevlo', 'kevlo' ) }
				subtitle={ __( 'What each Kevlo plugin on your site did. Drag a section to move it.', 'kevlo' ) }
				actions={ actions }
			/>

			{ error && <LoadError error={ error } onRetry={ load } /> }

			{ ! data && loading && (
				<div className="kevlo-overview__loading">
					<Skeleton height={ 150 } />
					<Skeleton height={ 150 } />
				</div>
			) }

			{ data && ! sections.length && (
				<EmptyState icon="chart" title={ __( 'No numbers yet', 'kevlo' ) }>
					{ __( 'They appear here as your Kevlo plugins get to work.', 'kevlo' ) }
				</EmptyState>
			) }

			<div className={ classnames( 'kevlo-overview__sections', { 'is-loading': loading && data } ) }>
				{ sections.map( ( section, index ) => (
					<Section key={ section.id } section={ section } prefs={ prefs } live={ data.live } index={ index } count={ sections.length } onMove={ move } drag={ drag } />
				) ) }
			</div>

			{ data && (
				<p className="kevlo-overview__foot">
					{ updated && sprintf( /* translators: %s: time. */ __( 'Updated at %s.', 'kevlo' ), updated.toLocaleTimeString( [], { hour: 'numeric', minute: '2-digit' } ) ) }{ ' ' }
					<Button variant="link" onClick={ load }>
						{ __( 'Refresh', 'kevlo' ) }
					</Button>
					{ ! overview.hasWoo && <span> { __( 'Visitors and page views aren’t counted by Kevlo.', 'kevlo' ) }</span> }
				</p>
			) }

			<AddStats
				open={ picking }
				onClose={ () => {
					setPicking( false );
					if ( window.location.hash === '#add-stats' ) {
						window.history.replaceState( null, '', window.location.pathname + window.location.search );
					}
				} }
				sections={ sections }
				prefs={ prefs }
				onSave={ savePrefs }
			/>

			<Modal open={ options } onClose={ () => setOptions( false ) } title={ __( 'Page options', 'kevlo' ) } subtitle={ __( 'For everyone on this site. You can also change these in the settings of any Kevlo plugin.', 'kevlo' ) }>
				<OverviewSwitches
					onChange={ ( saved ) => {
						if ( ! saved.page ) {
							window.location.href = saved.url;
						}
					} }
				/>
			</Modal>
		</Page>
	);
}
