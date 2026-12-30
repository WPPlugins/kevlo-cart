import classnames from 'classnames';
import { __, sprintf } from '@wordpress/i18n';

import { Checkbox } from './Form';
import { Icon } from './Icon';
import { Skeleton } from './Spinner';

/**
 * Data table.
 *
 * columns: [{ key, label, render(row) => node, sortable, align: 'right', width }]
 * sort:    { key, dir: 'asc'|'desc' }, onSort( key )
 * selectable rows: pass `selected` (array of ids) and `onSelect( ids )`.
 * onRowClick( row ) makes rows clickable.
 */
export function Table( { columns, rows, loading = false, rowKey = 'id', sort, onSort, selected, onSelect, onRowClick, empty, skeletonRows = 6 } ) {
	const selectable = Array.isArray( selected ) && onSelect;
	const ids = ( rows || [] ).map( ( row ) => row[ rowKey ] );
	const allSelected = selectable && ids.length > 0 && ids.every( ( id ) => selected.includes( id ) );
	const someSelected = selectable && ! allSelected && ids.some( ( id ) => selected.includes( id ) );

	const toggleAll = ( checked ) => onSelect( checked ? Array.from( new Set( [ ...selected, ...ids ] ) ) : selected.filter( ( id ) => ! ids.includes( id ) ) );
	const toggleOne = ( id, checked ) => onSelect( checked ? [ ...selected, id ] : selected.filter( ( x ) => x !== id ) );

	return (
		<div className="kevlo-table-wrap">
			<table className={ classnames( 'kevlo-table', { 'is-clickable': !! onRowClick } ) }>
				<thead>
					<tr>
						{ selectable && (
							<th className="kevlo-table__check">
								<Checkbox checked={ allSelected } indeterminate={ someSelected } onChange={ toggleAll } />
							</th>
						) }
						{ columns.map( ( column ) => {
							const active = sort && sort.key === column.key;
							return (
								<th key={ column.key } style={ { width: column.width, textAlign: column.align } } aria-sort={ active ? ( sort.dir === 'asc' ? 'ascending' : 'descending' ) : undefined }>
									{ column.sortable && onSort ? (
										<button type="button" className={ classnames( 'kevlo-table__sort', { 'is-active': active } ) } onClick={ () => onSort( column.key ) }>
											{ column.label }
											<Icon name="chevronDown" size={ 14 } className={ active && sort.dir === 'asc' ? 'is-flipped' : '' } />
										</button>
									) : (
										column.label
									) }
								</th>
							);
						} ) }
					</tr>
				</thead>
				<tbody>
					{ loading &&
						! rows?.length &&
						Array.from( { length: skeletonRows } ).map( ( _, index ) => (
							<tr key={ `s${ index }` }>
								{ selectable && <td /> }
								{ columns.map( ( column ) => (
									<td key={ column.key }>
										<Skeleton width="70%" />
									</td>
								) ) }
							</tr>
						) ) }
					{ ( rows || [] ).map( ( row ) => (
						<tr
							key={ row[ rowKey ] }
							className={ classnames( { 'is-selected': selectable && selected.includes( row[ rowKey ] ) } ) }
							onClick={ onRowClick ? () => onRowClick( row ) : undefined }
							tabIndex={ onRowClick ? 0 : undefined }
							onKeyDown={ onRowClick ? ( event ) => event.key === 'Enter' && onRowClick( row ) : undefined }
						>
							{ selectable && (
								// eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
								<td className="kevlo-table__check" onClick={ ( event ) => event.stopPropagation() }>
									<Checkbox checked={ selected.includes( row[ rowKey ] ) } onChange={ ( checked ) => toggleOne( row[ rowKey ], checked ) } />
								</td>
							) }
							{ columns.map( ( column ) => (
								<td key={ column.key } style={ { textAlign: column.align } }>
									{ column.render ? column.render( row ) : row[ column.key ] }
								</td>
							) ) }
						</tr>
					) ) }
				</tbody>
			</table>
			{ ! loading && ! rows?.length && empty && <div className="kevlo-table__empty">{ empty }</div> }
		</div>
	);
}

/** "Showing 1–25 of 340" with prev/next. */
export function Pagination( { page, perPage, total, onChange } ) {
	const pages = Math.max( 1, Math.ceil( ( total || 0 ) / perPage ) );

	if ( ! total ) {
		return null;
	}

	const from = ( page - 1 ) * perPage + 1;
	const to = Math.min( total, page * perPage );

	return (
		<div className="kevlo-pagination">
			<span>
				{ sprintf(
					/* translators: 1: first row, 2: last row, 3: total rows. */
					__( 'Showing %1$s–%2$s of %3$s', 'kevlo' ),
					from.toLocaleString(),
					to.toLocaleString(),
					total.toLocaleString()
				) }
			</span>
			<div className="kevlo-pagination__buttons">
				<button type="button" disabled={ page <= 1 } onClick={ () => onChange( page - 1 ) } aria-label={ __( 'Previous page', 'kevlo' ) }>
					<Icon name="chevronLeft" size={ 16 } />
				</button>
				<span>
					{ page } / { pages }
				</span>
				<button type="button" disabled={ page >= pages } onClick={ () => onChange( page + 1 ) } aria-label={ __( 'Next page', 'kevlo' ) }>
					<Icon name="chevronRight" size={ 16 } />
				</button>
			</div>
		</div>
	);
}
