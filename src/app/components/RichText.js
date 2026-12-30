/**
 * Lightweight rich-text editor for email bodies, plus a plain-text editor for
 * SMS/WhatsApp. Both support inserting merge tags at the cursor.
 *
 *   <RichTextEditor value={ html } onChange={ setHtml } mergeTags={ tags } />
 *   <PlainTextEditor value={ text } onChange={ setText } mergeTags={ tags } maxSegments />
 *
 * mergeTags: [{ group, tags: [{ tag: '{{contact.first_name}}', label: 'First name' }] }]
 * (the shape returned by GET /merge-tags).
 *
 * Links: clicking into a link shows where it goes, with Edit and Remove. The
 * link and button tools open a small form (text + web address) instead of a
 * browser prompt. Buttons are links with class="button", which the email
 * template turns into real buttons and which take merge-tag addresses.
 */
import { useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import config from '../config';
import { Button } from './Button';
import { Field, TextInput } from './Form';
import { DropdownMenu, Modal } from './Overlay';
import { Icon } from './Icon';

function MergeTagButton( { mergeTags, onInsert } ) {
	if ( ! mergeTags?.length ) {
		return null;
	}

	const items = [];
	mergeTags.forEach( ( group, gi ) => {
		if ( gi > 0 ) {
			items.push( { divider: true } );
		}
		group.tags.forEach( ( tag ) => items.push( { label: `${ group.group }: ${ tag.label }`, onClick: () => onInsert( tag.tag ) } ) );
	} );

	return (
		<DropdownMenu
			align="right"
			items={ items }
			trigger={ ( { toggle } ) => (
				<button type="button" className="kevlo-rte__tool is-text" onClick={ toggle }>
					{ '{ }' } { __( 'Personalize', 'kevlo' ) }
				</button>
			) }
		/>
	);
}

const escapeHtml = ( text ) => String( text ).replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );

/** A link or button as HTML. Buttons go in their own paragraph. */
export function linkHtml( { text, url, button } ) {
	const href = escapeHtml( ( url || '' ).trim() );
	const label = escapeHtml( ( text || '' ).trim() || ( url || '' ).trim() );
	return button ? `<p><a class="button" href="${ href }">${ label }</a></p>` : `<a href="${ href }">${ label }</a>`;
}

/** Merge tags that make sense as a link address (…url…), for the "Link to" picker. */
function linkTags( mergeTags ) {
	const out = [];
	// Page addresses only: logos and images are …url tags too, but aren't somewhere to send people.
	( mergeTags || [] ).forEach( ( group ) => group.tags.forEach( ( tag ) => /url/i.test( tag.tag ) && ! /logo|image|img|avatar|photo/i.test( tag.tag ) && out.push( { ...tag, group: group.group } ) ) );
	return out;
}

/** A friendly name for an address: the merge tag's label, or the address itself. */
function describeUrl( url, mergeTags ) {
	const match = linkTags( mergeTags ).find( ( tag ) => tag.tag === ( url || '' ).trim() );
	return match ? `${ match.label } (${ match.tag })` : url;
}

/**
 * The form behind the link and button tools: the words people click and where
 * they go. value: { text, url, button, editing }.
 */
export function LinkModal( { open, value, onClose, onSave, onRemove, mergeTags } ) {
	const [ text, setText ] = useState( '' );
	const [ url, setUrl ] = useState( '' );
	const [ error, setError ] = useState( '' );

	useEffect( () => {
		if ( open ) {
			setText( value?.text || '' );
			setUrl( value?.url || '' );
			setError( '' );
		}
		// Only when it opens: callers may pass a new value object on every render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ open ] );

	const button = !! value?.button;
	const tags = linkTags( mergeTags );

	const save = ( event ) => {
		event?.preventDefault();
		const address = url.trim();
		if ( ! address || 'https://' === address ) {
			setError( __( 'Enter where it should go.', 'kevlo' ) );
			return;
		}
		if ( button && ! text.trim() ) {
			setError( __( 'Enter the button text.', 'kevlo' ) );
			return;
		}
		// "example.com/sale" → "https://example.com/sale"; leave merge tags, mailto: and tel: alone.
		const fixed = /^(https?:|mailto:|tel:|\{\{|#|\/)/i.test( address ) ? address : `https://${ address }`;
		onSave( { text: text.trim(), url: fixed, button } );
	};

	let title = button ? __( 'Add a button', 'kevlo' ) : __( 'Add a link', 'kevlo' );
	if ( value?.editing ) {
		title = button ? __( 'Edit button', 'kevlo' ) : __( 'Edit link', 'kevlo' );
	}

	return (
		<Modal
			open={ open }
			onClose={ onClose }
			title={ title }
			size="sm"
			footer={
				<>
					{ value?.editing && onRemove && (
						<Button variant="link" onClick={ onRemove } className="kevlo-rte__remove">
							{ button ? __( 'Remove button', 'kevlo' ) : __( 'Remove link', 'kevlo' ) }
						</Button>
					) }
					<span className="kevlo-rte__spacer" />
					<Button onClick={ onClose }>{ __( 'Cancel', 'kevlo' ) }</Button>
					<Button variant="primary" onClick={ save }>
						{ value?.editing ? __( 'Save', 'kevlo' ) : button ? __( 'Add button', 'kevlo' ) : __( 'Add link', 'kevlo' ) }
					</Button>
				</>
			}
		>
			<form onSubmit={ save }>
				<Field label={ button ? __( 'Button text', 'kevlo' ) : __( 'Text to show', 'kevlo' ) } help={ button ? __( 'e.g. Shop now', 'kevlo' ) : __( 'Leave empty to show the web address.', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } value={ text } onChange={ setText } placeholder={ button ? __( 'Shop now', 'kevlo' ) : '' } /> }
				</Field>
				<Field label={ __( 'Link to', 'kevlo' ) } error={ error } help={ __( 'A web address, e.g. https://yourstore.com/sale', 'kevlo' ) }>
					{ ( id ) => <TextInput id={ id } value={ url } onChange={ ( v ) => { setUrl( v ); setError( '' ); } } placeholder="https://" /> }
				</Field>
				{ tags.length > 0 && (
					<div className="kevlo-rte__quicklinks">
						<span>{ __( 'Or link to:', 'kevlo' ) }</span>
						{ tags.map( ( tag ) => (
							<button key={ tag.tag } type="button" className={ url.trim() === tag.tag ? 'is-active' : '' } onClick={ () => { setUrl( tag.tag ); setError( '' ); } } title={ `${ tag.group }: ${ tag.tag }` }>
								{ tag.label }
							</button>
						) ) }
					</div>
				) }
				<button type="submit" hidden />
			</form>
		</Modal>
	);
}

/** Brand colours from Settings → Email design first, then a few safe basics. */
function palette() {
	const d = config.emailDesign || {};
	const brand = [ d.brand_color, d.button_color, d.text_color ].filter( Boolean );
	const basics = [ '#111827', '#4b5563', '#9ca3af', '#dc2626', '#ea580c', '#16a34a', '#2563eb', '#7c3aed' ];
	return [ ...new Set( [ ...brand, ...basics ].map( ( c ) => c.toLowerCase() ) ) ];
}

function ColorTool( { onPick } ) {
	const [ open, setOpen ] = useState( false );
	const wrap = useRef();
	const colors = palette();

	useEffect( () => {
		if ( ! open ) {
			return;
		}
		const close = ( event ) => wrap.current && ! wrap.current.contains( event.target ) && setOpen( false );
		document.addEventListener( 'mousedown', close );
		return () => document.removeEventListener( 'mousedown', close );
	}, [ open ] );

	const pick = ( color ) => {
		onPick( color );
		setOpen( false );
	};

	return (
		<span className="kevlo-rte__color" ref={ wrap }>
			<button
				type="button"
				className="kevlo-rte__tool"
				aria-label={ __( 'Text colour', 'kevlo' ) }
				title={ __( 'Text colour', 'kevlo' ) }
				aria-expanded={ open }
				onMouseDown={ ( event ) => event.preventDefault() }
				onClick={ () => setOpen( ! open ) }
			>
				<span className="kevlo-rte__color-a">A</span>
			</button>
			{ open && (
				<div className="kevlo-rte__swatches" role="dialog" aria-label={ __( 'Text colour', 'kevlo' ) }>
					<div className="kevlo-rte__swatch-grid">
						{ colors.map( ( color ) => (
							<button key={ color } type="button" className="kevlo-rte__swatch" style={ { background: color } } aria-label={ color } title={ color } onMouseDown={ ( event ) => event.preventDefault() } onClick={ () => pick( color ) } />
						) ) }
					</div>
					<label className="kevlo-rte__swatch-custom">
						{ __( 'Custom', 'kevlo' ) }
						<input type="color" onChange={ ( event ) => pick( event.target.value ) } />
					</label>
					<button type="button" className="kevlo-rte__swatch-reset" onMouseDown={ ( event ) => event.preventDefault() } onClick={ () => pick( null ) }>
						{ __( 'Default colour', 'kevlo' ) }
					</button>
				</div>
			) }
		</span>
	);
}

export function RichTextEditor( { value, onChange, mergeTags, placeholder, minHeight = 220 } ) {
	const ref = useRef();
	const [ mode, setMode ] = useState( 'visual' );
	const lastValue = useRef( value );
	const saved = useRef( null );
	const [ activeLink, setActiveLink ] = useState( null );
	const [ linkForm, setLinkForm ] = useState( null );

	useEffect( () => {
		if ( mode === 'visual' && ref.current && value !== lastValue.current ) {
			ref.current.innerHTML = value || '';
			lastValue.current = value;
		}
	}, [ value, mode ] );

	useEffect( () => {
		if ( mode === 'visual' && ref.current ) {
			ref.current.innerHTML = value || '';
		}
		setActiveLink( null );
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ mode ] );

	// Remember the cursor (the toolbar and forms take focus away) and notice when it's inside a link.
	useEffect( () => {
		const track = () => {
			const sel = window.getSelection();
			if ( ! ref.current || ! sel.rangeCount || ! ref.current.contains( sel.anchorNode ) ) {
				return;
			}
			saved.current = sel.getRangeAt( 0 ).cloneRange();
			const node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
			const anchor = node?.closest( 'a' );
			setActiveLink( anchor && ref.current.contains( anchor ) ? anchor : null );
		};
		document.addEventListener( 'selectionchange', track );
		return () => document.removeEventListener( 'selectionchange', track );
	}, [] );

	const emit = () => {
		// Browsers write colours as rgb(…), which WordPress strips when saving; hex is kept.
		const html = ref.current.innerHTML.replace( /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)/g, ( m, r, g, b ) => '#' + [ r, g, b ].map( ( n ) => Number( n ).toString( 16 ).padStart( 2, '0' ) ).join( '' ) );
		lastValue.current = html;
		onChange( html );
	};

	const restore = () => {
		ref.current.focus();
		if ( saved.current ) {
			const sel = window.getSelection();
			sel.removeAllRanges();
			sel.addRange( saved.current );
		}
	};

	const exec = ( command, arg, css = false ) => {
		restore();
		// eslint-disable-next-line @wordpress/no-global-active-element
		document.execCommand( 'styleWithCSS', false, css );
		// eslint-disable-next-line @wordpress/no-global-active-element
		document.execCommand( command, false, arg );
		emit();
	};

	const color = ( value_ ) => {
		if ( value_ ) {
			exec( 'foreColor', value_, true );
			return;
		}
		// Default colour: drop colour styling from the selection.
		restore();
		const sel = window.getSelection();
		if ( sel.rangeCount ) {
			const range = sel.getRangeAt( 0 );
			const root = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
			[ root, ...root.querySelectorAll( '*' ) ].forEach( ( el ) => {
				if ( ref.current.contains( el ) && el !== ref.current && range.intersectsNode( el ) ) {
					el.style?.removeProperty( 'color' );
					if ( 'FONT' === el.tagName ) {
						el.removeAttribute( 'color' );
					}
				}
			} );
			emit();
		}
	};

	const openLink = ( button = false ) => {
		const anchor = activeLink && ref.current.contains( activeLink ) ? activeLink : null;
		if ( anchor ) {
			setLinkForm( { text: anchor.textContent, url: anchor.getAttribute( 'href' ) || '', button: anchor.classList.contains( 'button' ), editing: true, anchor } );
			return;
		}
		const selected = saved.current && ref.current.contains( saved.current.commonAncestorContainer ) ? saved.current.toString() : '';
		setLinkForm( { text: selected, url: button ? '{{shop.url}}' : 'https://', button, editing: false } );
	};

	const saveLink = ( { text, url } ) => {
		const form = linkForm;
		setLinkForm( null );
		if ( form.anchor && ref.current.contains( form.anchor ) ) {
			form.anchor.setAttribute( 'href', url );
			const label = text || url;
			if ( label !== form.anchor.textContent ) {
				form.anchor.textContent = label;
			}
			emit();
			setActiveLink( null );
			return;
		}
		restore();
		// eslint-disable-next-line @wordpress/no-global-active-element
		document.execCommand( 'insertHTML', false, linkHtml( { text, url, button: form.button } ) );
		emit();
	};

	const removeLink = ( anchor ) => {
		setLinkForm( null );
		if ( ! anchor || ! ref.current.contains( anchor ) ) {
			return;
		}
		const parent = anchor.parentNode;
		if ( anchor.classList.contains( 'button' ) ) {
			anchor.remove();
			if ( parent && parent !== ref.current && ! parent.textContent.trim() ) {
				parent.remove();
			}
		} else {
			anchor.replaceWith( ...anchor.childNodes );
		}
		setActiveLink( null );
		emit();
	};

	const insert = ( text ) => {
		if ( mode === 'html' ) {
			onChange( ( value || '' ) + text );
			return;
		}
		restore();
		// eslint-disable-next-line @wordpress/no-global-active-element
		document.execCommand( 'insertText', false, text );
		emit();
	};

	// Toolbar buttons keep the editor's selection: no focus change on mousedown.
	const tool = ( label, onClick, content ) => (
		<button type="button" className="kevlo-rte__tool" onMouseDown={ ( event ) => event.preventDefault() } onClick={ onClick } aria-label={ label } title={ label }>
			{ content }
		</button>
	);

	const activeHref = activeLink?.getAttribute( 'href' ) || '';
	const activeIsButton = !! activeLink?.classList.contains( 'button' );
	const canOpen = /^https?:\/\//i.test( activeHref );

	return (
		<div className="kevlo-rte">
			<div className="kevlo-rte__toolbar">
				{ mode === 'visual' && (
					<>
						{ tool( __( 'Bold', 'kevlo' ), () => exec( 'bold' ), <b>B</b> ) }
						{ tool( __( 'Italic', 'kevlo' ), () => exec( 'italic' ), <i>I</i> ) }
						{ tool( __( 'Underline', 'kevlo' ), () => exec( 'underline' ), <u>U</u> ) }
						<ColorTool onPick={ color } />
						<span className="kevlo-rte__sep" />
						{ tool( __( 'Heading', 'kevlo' ), () => exec( 'formatBlock', 'H2' ), 'H' ) }
						{ tool( __( 'Normal text', 'kevlo' ), () => exec( 'formatBlock', 'P' ), '¶' ) }
						{ tool( __( 'Bulleted list', 'kevlo' ), () => exec( 'insertUnorderedList' ), '•' ) }
						{ tool( __( 'Numbered list', 'kevlo' ), () => exec( 'insertOrderedList' ), <Icon name="listNumbered" size={ 15 } /> ) }
						<span className="kevlo-rte__sep" />
						{ tool( __( 'Align left', 'kevlo' ), () => exec( 'justifyLeft', null, true ), <Icon name="alignLeft" size={ 15 } /> ) }
						{ tool( __( 'Align centre', 'kevlo' ), () => exec( 'justifyCenter', null, true ), <Icon name="alignCenter" size={ 15 } /> ) }
						{ tool( __( 'Align right', 'kevlo' ), () => exec( 'justifyRight', null, true ), <Icon name="alignRight" size={ 15 } /> ) }
						<span className="kevlo-rte__sep" />
						{ tool( __( 'Link', 'kevlo' ), () => openLink( false ), <Icon name="link" size={ 15 } /> ) }
						<button type="button" className="kevlo-rte__tool is-text" onMouseDown={ ( event ) => event.preventDefault() } onClick={ () => openLink( true ) } title={ __( 'Add a button', 'kevlo' ) }>
							{ __( 'Button', 'kevlo' ) }
						</button>
						{ tool( __( 'Clear formatting', 'kevlo' ), () => exec( 'removeFormat' ), <Icon name="clearFormat" size={ 15 } /> ) }
					</>
				) }
				<span className="kevlo-rte__spacer" />
				<MergeTagButton mergeTags={ mergeTags } onInsert={ insert } />
				<button type="button" className="kevlo-rte__tool is-text" onClick={ () => setMode( mode === 'visual' ? 'html' : 'visual' ) }>
					{ mode === 'visual' ? 'HTML' : __( 'Visual', 'kevlo' ) }
				</button>
			</div>
			{ mode === 'visual' && activeLink && (
				<div className="kevlo-rte__linkbar" role="status">
					<Icon name="link" size={ 14 } />
					<span className="kevlo-rte__linkbar-text">
						{ activeIsButton ? __( 'Button goes to', 'kevlo' ) : __( 'Link goes to', 'kevlo' ) }{ ' ' }
						{ canOpen ? (
							<a href={ activeHref } target="_blank" rel="noreferrer noopener">
								{ describeUrl( activeHref, mergeTags ) }
							</a>
						) : (
							<strong>{ activeHref ? describeUrl( activeHref, mergeTags ) : __( 'nowhere yet', 'kevlo' ) }</strong>
						) }
					</span>
					<Button variant="link" size="sm" onMouseDown={ ( event ) => event.preventDefault() } onClick={ () => openLink( activeIsButton ) }>
						{ __( 'Edit', 'kevlo' ) }
					</Button>
					<Button variant="link" size="sm" onMouseDown={ ( event ) => event.preventDefault() } onClick={ () => removeLink( activeLink ) }>
						{ __( 'Remove', 'kevlo' ) }
					</Button>
				</div>
			) }
			{ mode === 'visual' ? (
				<div
					ref={ ref }
					className="kevlo-rte__content"
					contentEditable
					suppressContentEditableWarning
					style={ { minHeight } }
					data-placeholder={ placeholder }
					onInput={ emit }
					onBlur={ emit }
				/>
			) : (
				<textarea className="kevlo-rte__html" style={ { minHeight } } value={ value || '' } onChange={ ( event ) => onChange( event.target.value ) } />
			) }
			<LinkModal open={ !! linkForm } value={ linkForm } mergeTags={ mergeTags } onClose={ () => setLinkForm( null ) } onSave={ saveLink } onRemove={ () => removeLink( linkForm?.anchor ) } />
		</div>
	);
}

/** GSM-7 vs UCS-2 segment counting so users see what an SMS will cost. */
export function smsSegments( text ) {
	const gsm = /^[\n\r @£$¥èéùìòÇØøÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/.test( text );
	const length = [ ...text ].length;
	const single = gsm ? 160 : 70;
	const multi = gsm ? 153 : 67;
	return { length, segments: length === 0 ? 0 : length <= single ? 1 : Math.ceil( length / multi ), unicode: ! gsm };
}

export function PlainTextEditor( { value, onChange, mergeTags, placeholder, rows = 5, showSegments = false } ) {
	const ref = useRef();
	const text = value || '';
	const info = smsSegments( text );

	const insert = ( tag ) => {
		const el = ref.current;
		const start = el?.selectionStart ?? text.length;
		const end = el?.selectionEnd ?? text.length;
		onChange( text.slice( 0, start ) + tag + text.slice( end ) );
		setTimeout( () => {
			el?.focus();
			el?.setSelectionRange( start + tag.length, start + tag.length );
		} );
	};

	return (
		<div className="kevlo-rte is-plain">
			<div className="kevlo-rte__toolbar">
				<span className="kevlo-rte__spacer" />
				<MergeTagButton mergeTags={ mergeTags } onInsert={ insert } />
			</div>
			<textarea ref={ ref } className="kevlo-rte__html" rows={ rows } value={ text } placeholder={ placeholder } onChange={ ( event ) => onChange( event.target.value ) } />
			{ showSegments && (
				<div className="kevlo-rte__meta">
					{ sprintf(
						/* translators: 1: characters, 2: SMS segments. */
						__( '%1$d characters · %2$d SMS segment(s)', 'kevlo' ),
						info.length,
						info.segments
					) }
					{ info.unicode && ` · ${ __( 'contains emoji/unicode (70 chars per segment)', 'kevlo' ) }` }
				</div>
			) }
		</div>
	);
}
