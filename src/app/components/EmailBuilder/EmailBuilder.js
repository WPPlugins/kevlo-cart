/**
 * Block-based email builder: stack sections (each with its own background,
 * text colour, spacing and alignment) and fill them with headings, text,
 * buttons, images, lists, coupon codes, dividers and spacers.
 *
 *   <EmailBuilder doc={ doc } onChange={ setDoc } mergeTags={ groups } />
 *
 * The parent compiles the doc to HTML with compile() from ./blocks.
 */
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import config from '../../config';
import { Button } from '../Button';
import { Field, Select, TextArea, TextInput, Toggle } from '../Form';
import { Icon } from '../Icon';
import { LookupSelect } from '../LookupSelect';
import { DropdownMenu, Segmented } from '../Overlay';
import { RichTextEditor } from '../RichText';
import { BLOCK_TYPES, blockTypes, brand, hasOrderTags, newBlock, newSection, PRODUCT_SOURCES, themeColors, uid } from './blocks';
import './email-builder.scss';

const ALIGN_OPTIONS = [
	{ value: 'left', label: __( 'Left', 'kevlo' ) },
	{ value: 'center', label: __( 'Center', 'kevlo' ) },
	{ value: 'right', label: __( 'Right', 'kevlo' ) },
];

const BLOCK_ALIGN = [ { value: '', label: __( 'Section', 'kevlo' ) }, ...ALIGN_OPTIONS ];

function typeLabel( type ) {
	return BLOCK_TYPES.find( ( t ) => t.type === type )?.label || type;
}

function move( list, index, delta ) {
	const next = [ ...list ];
	const target = index + delta;
	if ( target < 0 || target >= next.length ) {
		return list;
	}
	[ next[ index ], next[ target ] ] = [ next[ target ], next[ index ] ];
	return next;
}

/** Open the WordPress media library and hand back the chosen image URL. */
export function pickImage( onPick ) {
	if ( ! window.wp?.media ) {
		return;
	}
	const frame = window.wp.media( { title: __( 'Choose an image', 'kevlo' ), library: { type: 'image' }, multiple: false } );
	frame.on( 'select', () => {
		const file = frame.state().get( 'selection' ).first().toJSON();
		onPick( file.url, file.alt || '' );
	} );
	frame.open();
}

function ColorField( { label, value, onChange, auto = __( 'Auto', 'kevlo' ), fallback = '#ffffff' } ) {
	return (
		<div className="kevlo-eb__color">
			<span className="kevlo-eb__label">{ label }</span>
			<span className="kevlo-eb__color-row">
				<input type="color" value={ value || fallback } onChange={ ( event ) => onChange( event.target.value ) } aria-label={ label } />
				<input type="text" className="kevlo-input" value={ value || '' } placeholder={ auto } onChange={ ( event ) => onChange( event.target.value.trim() ) } maxLength={ 7 } />
				{ value && (
					<button type="button" className="kevlo-eb__link" onClick={ () => onChange( '' ) }>
						{ auto }
					</button>
				) }
			</span>
		</div>
	);
}

function IconAction( { icon, label, onClick, disabled, tone, flip } ) {
	return (
		<button type="button" className={ `kevlo-eb__icon${ tone ? ` is-${ tone }` : '' }${ flip ? ' is-flip' : '' }` } title={ label } aria-label={ label } onClick={ onClick } disabled={ disabled }>
			<Icon name={ icon } size={ 14 } />
		</button>
	);
}

/** One-line summary of a collapsed block. */
function summary( block ) {
	switch ( block.type ) {
		case 'heading':
			return block.text;
		case 'text':
			return ( block.html || '' ).replace( /<[^>]+>/g, ' ' ).replace( /\s+/g, ' ' ).trim();
		case 'button':
			return `${ block.label } → ${ block.url }`;
		case 'image':
			if ( block.src ) {
				return block.src.split( '/' ).pop();
			}
			return block.hint ? sprintf( /* translators: %s: what the image should show. */ __( 'Choose an image: %s', 'kevlo' ), block.hint ) : __( 'No image chosen yet', 'kevlo' );
		case 'list':
			return ( block.items || [] ).join( ' · ' );
		case 'coupon':
			return block.code;
		case 'spacer':
			return sprintf( /* translators: %d: pixels. */ __( '%dpx of space', 'kevlo' ), block.height );
		case 'product':
			if ( block.source && block.source !== 'picked' ) {
				const source = PRODUCT_SOURCES.find( ( s ) => s.value === block.source );
				return sprintf( /* translators: 1: number of products, 2: e.g. Best sellers. */ __( '%1$d × %2$s', 'kevlo' ), block.count || 4, source ? source.label : block.source );
			}
			return ( block.ids || [] ).length
				? sprintf( /* translators: %d: number of products. */ _n( '%d product', '%d products', block.ids.length, 'kevlo' ), block.ids.length )
				: __( 'No products chosen yet', 'kevlo' );
		case 'order_summary':
			return __( 'Items, subtotal, shipping and total', 'kevlo' );
		case 'order_details':
			return __( 'Order number, date, payment and total', 'kevlo' );
		case 'order_address':
			return { billing: __( 'Billing address', 'kevlo' ), shipping: __( 'Shipping address', 'kevlo' ) }[ block.which ] || __( 'Billing and shipping addresses', 'kevlo' );
		case 'order_downloads':
			return __( 'Download links, when the order has any', 'kevlo' );
		case 'order_note':
			return __( 'The customer’s checkout note, when they left one', 'kevlo' );
	}
	return '';
}

/** Explains that an order block is filled in for each order. */
function OrderBlockNote( { children } ) {
	return (
		<p className="kevlo-eb__note">
			<Icon name="info" size={ 14 } />
			<span>
				{ children } { __( 'It’s filled in with each customer’s own order when the email is sent; the preview shows sample data.', 'kevlo' ) }
			</span>
		</p>
	);
}

function BlockEditor( { block, set, mergeTags } ) {
	const align = (
		<Field label={ __( 'Alignment', 'kevlo' ) }>
			<Segmented value={ block.align || '' } onChange={ ( v ) => set( { align: v } ) } options={ BLOCK_ALIGN } />
		</Field>
	);

	switch ( block.type ) {
		case 'heading':
			return (
				<>
					<Field label={ __( 'Heading', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.text } onChange={ ( v ) => set( { text: v } ) } /> }</Field>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Size', 'kevlo' ) }>
							<Segmented
								value={ String( block.level ) }
								onChange={ ( v ) => set( { level: Number( v ) } ) }
								options={ [
									{ value: '1', label: __( 'Large', 'kevlo' ) },
									{ value: '2', label: __( 'Medium', 'kevlo' ) },
									{ value: '3', label: __( 'Small', 'kevlo' ) },
								] }
							/>
						</Field>
						{ align }
					</div>
				</>
			);

		case 'text':
			return (
				<>
					<RichTextEditor value={ block.html } onChange={ ( v ) => set( { html: v } ) } mergeTags={ mergeTags } minHeight={ 90 } />
					{ align }
				</>
			);

		case 'button':
			return (
				<>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Button text', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.label } onChange={ ( v ) => set( { label: v } ) } /> }</Field>
						<Field label={ __( 'Link', 'kevlo' ) } help={ __( 'A web address, or a merge tag like {{shop.url}}.', 'kevlo' ) }>
							{ ( id ) => <TextInput id={ id } value={ block.url } onChange={ ( v ) => set( { url: v } ) } placeholder="https://" /> }
						</Field>
					</div>
					<div className="kevlo-eb__row">
						<ColorField label={ __( 'Button colour', 'kevlo' ) } value={ block.bg } onChange={ ( v ) => set( { bg: v } ) } fallback={ brand().button } />
						<ColorField label={ __( 'Text colour', 'kevlo' ) } value={ block.fg } onChange={ ( v ) => set( { fg: v } ) } fallback={ brand().buttonText } />
					</div>
					{ align }
				</>
			);

		case 'image':
			return (
				<>
					{ ! block.src && block.hint && (
						<p className="kevlo-eb__note is-ai">
							<Icon name="sparkle" size={ 14 } />
							<span>
								<strong>{ __( 'Suggested image:', 'kevlo' ) }</strong> { block.hint }
							</span>
						</p>
					) }
					<div className="kevlo-eb__image">
						{ block.src ? <img src={ block.src } alt="" /> : <span className="kevlo-eb__image-empty"><Icon name="eye" size={ 20 } /></span> }
						<div>
							<Button size="sm" onClick={ () => pickImage( ( url, alt ) => set( { src: url, alt: block.alt || alt } ) ) }>
								{ block.src ? __( 'Replace image', 'kevlo' ) : __( 'Choose image', 'kevlo' ) }
							</Button>
							<TextInput value={ block.src } onChange={ ( v ) => set( { src: v } ) } placeholder={ __( 'or paste an image URL', 'kevlo' ) } />
						</div>
					</div>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Alt text', 'kevlo' ) } help={ __( 'Shown when images are blocked.', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.alt } onChange={ ( v ) => set( { alt: v } ) } /> }</Field>
						<Field label={ __( 'Link (optional)', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.link } onChange={ ( v ) => set( { link: v } ) } placeholder="https://" /> }</Field>
					</div>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Width', 'kevlo' ) }>
							<Segmented
								value={ String( block.width || 100 ) }
								onChange={ ( v ) => set( { width: Number( v ) } ) }
								options={ [
									{ value: '100', label: __( 'Full', 'kevlo' ) },
									{ value: '75', label: '¾' },
									{ value: '50', label: '½' },
									{ value: '33', label: '⅓' },
								] }
							/>
						</Field>
						{ align }
					</div>
					<Toggle checked={ block.rounded } onChange={ ( v ) => set( { rounded: v } ) } label={ __( 'Rounded corners', 'kevlo' ) } />
				</>
			);

		case 'list':
			return (
				<>
					<Field label={ __( 'Items', 'kevlo' ) } help={ __( 'One per line.', 'kevlo' ) }>
						{ ( id ) => <TextArea id={ id } rows={ 4 } value={ ( block.items || [] ).join( '\n' ) } onChange={ ( v ) => set( { items: v.split( '\n' ) } ) } /> }
					</Field>
					<Field label={ __( 'Style', 'kevlo' ) }>
						<Segmented
							value={ block.style }
							onChange={ ( v ) => set( { style: v } ) }
							options={ [
								{ value: 'checks', label: __( '✓ Ticks', 'kevlo' ) },
								{ value: 'bullets', label: __( '• Bullets', 'kevlo' ) },
								{ value: 'numbers', label: __( '1. Numbers', 'kevlo' ) },
							] }
						/>
					</Field>
				</>
			);

		case 'coupon':
			return (
				<>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Code', 'kevlo' ) } help={ __( 'In automations, {{coupon.code}} inserts a personal code.', 'kevlo' ) }>
							{ ( id ) => <TextInput id={ id } value={ block.code } onChange={ ( v ) => set( { code: v } ) } /> }
						</Field>
						<ColorField label={ __( 'Colour', 'kevlo' ) } value={ block.color } onChange={ ( v ) => set( { color: v } ) } fallback={ brand().brand } />
					</div>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Label above', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.label } onChange={ ( v ) => set( { label: v } ) } /> }</Field>
						<Field label={ __( 'Note below', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.note } onChange={ ( v ) => set( { note: v } ) } /> }</Field>
					</div>
				</>
			);

		case 'divider':
			return <ColorField label={ __( 'Line colour', 'kevlo' ) } value={ block.color } onChange={ ( v ) => set( { color: v } ) } fallback="#e5e7eb" />;

		case 'spacer':
			return (
				<Field label={ __( 'Height', 'kevlo' ) }>
					<Select
						value={ String( block.height ) }
						onChange={ ( v ) => set( { height: Number( v ) } ) }
						options={ [ 8, 16, 24, 32, 48, 64 ].map( ( h ) => ( { value: String( h ), label: `${ h }px` } ) ) }
					/>
				</Field>
			);

		case 'product':
			return (
				<>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Which products', 'kevlo' ) }>
							{ ( id ) => <Select id={ id } value={ block.source || 'picked' } onChange={ ( v ) => set( { source: v } ) } options={ PRODUCT_SOURCES } /> }
						</Field>
						{ block.source && block.source !== 'picked' && (
							<Field label={ __( 'How many', 'kevlo' ) }>
								{ ( id ) => <Select id={ id } value={ String( block.count || 4 ) } onChange={ ( v ) => set( { count: Number( v ) } ) } options={ [ 1, 2, 3, 4, 6, 8 ].map( ( n ) => ( { value: String( n ), label: String( n ) } ) ) } /> }
							</Field>
						) }
					</div>
					{ ( ! block.source || block.source === 'picked' ) ? (
						<Field label={ __( 'Products', 'kevlo' ) } help={ __( 'Pictures, names and prices are taken from your store when the email is sent, so they’re always up to date.', 'kevlo' ) }>
							<LookupSelect lookup="products" value={ block.ids || [] } onChange={ ( ids ) => set( { ids: ids.slice( 0, 12 ) } ) } placeholder={ __( 'Search products…', 'kevlo' ) } />
						</Field>
					) : (
						<p className="kevlo-help">
							{ block.source === 'related'
								? __( 'Chosen for each customer when the email is sent: products that go with what they ordered, left in their cart or looked at (your cross-sells first). Anyone without those sees your best sellers.', 'kevlo' )
								: __( 'Chosen from your store when the email is sent, so it’s always current. Only products in stock are shown.', 'kevlo' ) }
							{ block.source === 'sale' && config.emailStore && ! ( config.emailStore.sale || [] ).length && (
								<strong> { __( 'Nothing is on sale right now, so this block stays empty until you set sale prices in WooCommerce.', 'kevlo' ) }</strong>
							) }
						</p>
					) }
					<div className="kevlo-eb__row">
						<Field label={ __( 'Layout', 'kevlo' ) }>
							<Segmented
								value={ block.layout || 'list' }
								onChange={ ( v ) => set( { layout: v } ) }
								options={ [
									{ value: 'list', label: __( 'List', 'kevlo' ) },
									{ value: 'grid', label: __( 'Grid of 2', 'kevlo' ) },
								] }
							/>
						</Field>
						<Field label={ __( 'Button text', 'kevlo' ) }>{ ( id ) => <TextInput id={ id } value={ block.button } onChange={ ( v ) => set( { button: v } ) } disabled={ ! block.showButton } /> }</Field>
					</div>
					<div className="kevlo-eb__row">
						<Toggle checked={ block.price !== false } onChange={ ( v ) => set( { price: v } ) } label={ __( 'Show price', 'kevlo' ) } />
						<Toggle checked={ block.showButton !== false } onChange={ ( v ) => set( { showButton: v } ) } label={ __( 'Show button', 'kevlo' ) } />
					</div>
				</>
			);

		case 'order_summary':
			return <OrderBlockNote>{ __( 'Every item with its picture, then the subtotal, discount, shipping, tax, payment method and total — like WooCommerce’s own order emails.', 'kevlo' ) }</OrderBlockNote>;

		case 'order_details':
			return <OrderBlockNote>{ __( 'The order number, date, payment method and total, side by side.', 'kevlo' ) }</OrderBlockNote>;

		case 'order_address':
			return (
				<>
					<Field label={ __( 'Show', 'kevlo' ) }>
						<Segmented
							value={ block.which || 'both' }
							onChange={ ( v ) => set( { which: v } ) }
							options={ [
								{ value: 'both', label: __( 'Both', 'kevlo' ) },
								{ value: 'billing', label: __( 'Billing', 'kevlo' ) },
								{ value: 'shipping', label: __( 'Shipping', 'kevlo' ) },
							] }
						/>
					</Field>
					<OrderBlockNote>{ __( 'The shipping address is left out for orders that don’t ship, like downloads.', 'kevlo' ) }</OrderBlockNote>
				</>
			);

		case 'order_downloads':
			return <OrderBlockNote>{ __( 'Links to the files the customer bought. Nothing shows for orders without downloads.', 'kevlo' ) }</OrderBlockNote>;

		case 'order_note':
			return <OrderBlockNote>{ __( 'The note the customer typed at checkout, in a soft box. Nothing shows when they didn’t leave one.', 'kevlo' ) }</OrderBlockNote>;
	}
	return null;
}

function AddBlock( { onAdd, label, hasOrder } ) {
	return (
		<DropdownMenu
			align="left"
			items={ blockTypes( hasOrder ).map( ( t ) => ( { label: t.label, icon: t.icon, onClick: () => onAdd( t.type ) } ) ) }
			trigger={ ( { toggle } ) => (
				<button type="button" className="kevlo-eb__add-block" onClick={ toggle }>
					<Icon name="plus" size={ 14 } /> { label || __( 'Add block', 'kevlo' ) }
				</button>
			) }
		/>
	);
}

/** The blocks of one column, each collapsible, with an "Add block" menu. */
function BlockList( { blocks, setBlocks, openBlock, setOpenBlock, mergeTags, hasOrder, empty } ) {
	const addBlock = ( type ) => {
		const block = newBlock( type );
		setBlocks( [ ...blocks, block ] );
		setOpenBlock( block.id );
	};

	return (
		<div className="kevlo-eb__blocks">
			{ blocks.map( ( block, bi ) => {
				const open = openBlock === block.id;
				const set = ( patch ) => setBlocks( blocks.map( ( b ) => ( b.id === block.id ? { ...b, ...patch } : b ) ) );
				return (
					<div key={ block.id } className={ `kevlo-eb__block${ open ? ' is-open' : '' }` }>
						<div className="kevlo-eb__block-head">
							<button type="button" className="kevlo-eb__block-title" onClick={ () => setOpenBlock( open ? null : block.id ) } aria-expanded={ open }>
								<strong>{ typeLabel( block.type ) }</strong>
								{ ! open && <span>{ summary( block ) }</span> }
							</button>
							<IconAction icon="chevronDown" label={ __( 'Move down', 'kevlo' ) } onClick={ () => setBlocks( move( blocks, bi, 1 ) ) } disabled={ bi === blocks.length - 1 } />
							<IconAction icon="chevronDown" flip label={ __( 'Move up', 'kevlo' ) } onClick={ () => setBlocks( move( blocks, bi, -1 ) ) } disabled={ bi === 0 } />
							<IconAction
								icon="copy"
								label={ __( 'Duplicate', 'kevlo' ) }
								onClick={ () => {
									const next = [ ...blocks ];
									next.splice( bi + 1, 0, { ...block, id: uid() } );
									setBlocks( next );
								} }
							/>
							<IconAction icon="trash" label={ __( 'Delete', 'kevlo' ) } tone="danger" onClick={ () => setBlocks( blocks.filter( ( b ) => b.id !== block.id ) ) } />
						</div>
						{ open && (
							<div className="kevlo-eb__block-body">
								<BlockEditor block={ block } set={ set } mergeTags={ mergeTags } />
							</div>
						) }
					</div>
				);
			} ) }
			{ ! blocks.length && <p className="kevlo-eb__empty">{ empty }</p> }
			<AddBlock onAdd={ addBlock } hasOrder={ hasOrder } />
		</div>
	);
}

function SectionCard( { section, index, count, update, remove, duplicate, shift, openBlock, setOpenBlock, mergeTags, hasOrder } ) {
	const [ styling, setStyling ] = useState( false );
	const s = section.style || {};
	const setStyle = ( patch ) => update( { ...section, style: { ...s, ...patch } } );
	const themed = themeColors( s.theme );
	const listProps = { openBlock, setOpenBlock, mergeTags, hasOrder };

	return (
		<div className="kevlo-eb__section">
			<div className="kevlo-eb__section-head">
				<span className="kevlo-eb__swatch" style={ { background: themed ? themed.bg : s.bg || brand().content, backgroundImage: s.bgImage ? `url(${ s.bgImage })` : undefined } } />
				<strong>{ sprintf( /* translators: %d: section number. */ __( 'Section %d', 'kevlo' ), index + 1 ) }</strong>
				<button type="button" className={ `kevlo-eb__style-toggle${ styling ? ' is-on' : '' }` } onClick={ () => setStyling( ! styling ) }>
					<Icon name="settings" size={ 13 } /> { __( 'Background & layout', 'kevlo' ) }
				</button>
				<span className="kevlo-eb__spacer" />
				<IconAction icon="chevronDown" label={ __( 'Move section down', 'kevlo' ) } onClick={ () => shift( 1 ) } disabled={ index === count - 1 } />
				<IconAction icon="chevronDown" flip label={ __( 'Move section up', 'kevlo' ) } onClick={ () => shift( -1 ) } disabled={ index === 0 } />
				<IconAction icon="copy" label={ __( 'Duplicate section', 'kevlo' ) } onClick={ duplicate } />
				<IconAction icon="trash" label={ __( 'Delete section', 'kevlo' ) } onClick={ remove } disabled={ count === 1 } tone="danger" />
			</div>

			{ styling && (
				<div className="kevlo-eb__section-style">
					<Toggle
						checked={ !! themed }
						onChange={ ( on ) => setStyle( on ? { theme: 'hero', bg: '', color: '' } : { theme: '', bg: themed.bg, color: themed.color } ) }
						label={ __( 'Use your email style’s heading colours', 'kevlo' ) }
						help={ __( 'Follows Settings → Email design, so a new style changes this section too.', 'kevlo' ) }
					/>
					{ ! themed && (
						<div className="kevlo-eb__row">
							<ColorField label={ __( 'Background colour', 'kevlo' ) } value={ s.bg } onChange={ ( v ) => setStyle( { bg: v } ) } auto={ __( 'None', 'kevlo' ) } fallback={ brand().content } />
							<ColorField label={ __( 'Text colour', 'kevlo' ) } value={ s.color } onChange={ ( v ) => setStyle( { color: v } ) } fallback={ brand().text } />
						</div>
					) }
					<div className="kevlo-eb__bgimage">
						<span className="kevlo-eb__label">{ __( 'Background image', 'kevlo' ) }</span>
						<span className="kevlo-eb__color-row">
							<Button size="sm" onClick={ () => pickImage( ( url ) => setStyle( { bgImage: url } ) ) }>
								{ s.bgImage ? __( 'Replace', 'kevlo' ) : __( 'Choose image', 'kevlo' ) }
							</Button>
							<TextInput value={ s.bgImage } onChange={ ( v ) => setStyle( { bgImage: v } ) } placeholder="https://" />
							{ s.bgImage && (
								<button type="button" className="kevlo-eb__link" onClick={ () => setStyle( { bgImage: '' } ) }>
									{ __( 'Remove', 'kevlo' ) }
								</button>
							) }
						</span>
						{ s.bgImage && <small className="kevlo-eb__hint">{ __( 'Outlook on Windows shows the background colour instead, so pick one that also works.', 'kevlo' ) }</small> }
					</div>
					<div className="kevlo-eb__row">
						<Field label={ __( 'Spacing', 'kevlo' ) }>
							<Segmented
								value={ s.padding || 'md' }
								onChange={ ( v ) => setStyle( { padding: v } ) }
								options={ [
									{ value: 'sm', label: __( 'Tight', 'kevlo' ) },
									{ value: 'md', label: __( 'Normal', 'kevlo' ) },
									{ value: 'lg', label: __( 'Roomy', 'kevlo' ) },
									{ value: 'none', label: __( 'Edge to edge', 'kevlo' ) },
								] }
							/>
						</Field>
						<Field label={ __( 'Align content', 'kevlo' ) }>
							<Segmented value={ s.align || 'left' } onChange={ ( v ) => setStyle( { align: v } ) } options={ ALIGN_OPTIONS } />
						</Field>
					</div>
					<Field label={ __( 'Columns', 'kevlo' ) } help={ section.columns ? __( 'Columns sit side by side on computers and stack on phones.', 'kevlo' ) : '' }>
						<Segmented
							value={ section.columns || '' }
							onChange={ ( v ) => update( { ...section, columns: v, blocks2: section.blocks2 || [] } ) }
							options={ [
								{ value: '', label: __( 'One', 'kevlo' ) },
								{ value: '1-1', label: __( 'Two', 'kevlo' ) },
								{ value: '1-2', label: __( 'Narrow + wide', 'kevlo' ) },
								{ value: '2-1', label: __( 'Wide + narrow', 'kevlo' ) },
							] }
						/>
					</Field>
					{ ! section.columns && ( section.blocks2 || [] ).length > 0 && (
						<small className="kevlo-eb__hint">{ __( 'The second column’s blocks are kept but hidden. Pick two columns again to show them.', 'kevlo' ) }</small>
					) }
				</div>
			) }

			{ section.columns ? (
				<div className={ `kevlo-eb__columns is-${ section.columns }` }>
					<div>
						<span className="kevlo-eb__col-label">{ __( 'Left column', 'kevlo' ) }</span>
						<BlockList { ...listProps } blocks={ section.blocks } setBlocks={ ( blocks ) => update( { ...section, blocks } ) } empty={ __( 'Empty column.', 'kevlo' ) } />
					</div>
					<div>
						<span className="kevlo-eb__col-label">{ __( 'Right column', 'kevlo' ) }</span>
						<BlockList { ...listProps } blocks={ section.blocks2 || [] } setBlocks={ ( blocks2 ) => update( { ...section, blocks2 } ) } empty={ __( 'Empty column.', 'kevlo' ) } />
					</div>
				</div>
			) : (
				<BlockList { ...listProps } blocks={ section.blocks } setBlocks={ ( blocks ) => update( { ...section, blocks } ) } empty={ __( 'This section is empty. Add a block to fill it.', 'kevlo' ) } />
			) }
		</div>
	);
}

export function EmailBuilder( { doc, onChange, mergeTags } ) {
	const [ openBlock, setOpenBlock ] = useState( null );
	const sections = doc.sections || [];
	const setSections = ( next ) => onChange( { ...doc, sections: next } );
	const hasOrder = hasOrderTags( mergeTags );

	return (
		<div className="kevlo-eb">
			{ sections.map( ( section, index ) => (
				<SectionCard
					key={ section.id }
					section={ section }
					index={ index }
					count={ sections.length }
					mergeTags={ mergeTags }
					hasOrder={ hasOrder }
					openBlock={ openBlock }
					setOpenBlock={ setOpenBlock }
					update={ ( next ) => setSections( sections.map( ( s ) => ( s.id === section.id ? next : s ) ) ) }
					remove={ () => setSections( sections.filter( ( s ) => s.id !== section.id ) ) }
					shift={ ( delta ) => setSections( move( sections, index, delta ) ) }
					duplicate={ () => {
						const fresh = ( list ) => ( list || [] ).map( ( b ) => ( { ...b, id: uid() } ) );
						const copy = { ...section, id: uid( 's' ), blocks: fresh( section.blocks ), blocks2: fresh( section.blocks2 ) };
						const next = [ ...sections ];
						next.splice( index + 1, 0, copy );
						setSections( next );
					} }
				/>
			) ) }
			<button type="button" className="kevlo-eb__add-section" onClick={ () => setSections( [ ...sections, newSection() ] ) }>
				<Icon name="plus" size={ 16 } /> { __( 'Add section', 'kevlo' ) }
			</button>
		</div>
	);
}
