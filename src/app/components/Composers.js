/**
 * Message composers shared by the automation builder and campaign editor.
 *
 *   <EmailComposer value={ { subject, preheader, body } } onChange={ patch => … } context="cart" />
 *   <SmsComposer value={ text } onChange={ setText } context="order" purpose="marketing" />
 *   <WhatsAppTemplatePicker value={ { name, language, variables } } onChange={ … } context="order" />
 *
 * `context` is the merge-tag context (contact | order | cart) used for the
 * "Personalize" menus and the live email preview.
 */
import { useEffect, useMemo, useRef, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { api } from '../api';
import config, { pageUrl } from '../config';
import { Button } from './Button';
import { Field, Select, TextInput } from './Form';
import { Icon } from './Icon';
import { Callout } from './Layout';
import { DropdownMenu, Segmented } from './Overlay';
import { LinkModal, linkHtml, PlainTextEditor, RichTextEditor } from './RichText';
import { EmailBuilder, pickImage } from './EmailBuilder/EmailBuilder';
import { AiWriter, importSummary } from './EmailBuilder/AiWriter';
import { aiDraftReply, customBody, customCode, customFooterNotes, dropEmptyImages, fillNeededImage, importAiEmail, isCustomBody, removeNeededImages, unfinished } from './EmailBuilder/ai';
import { compile, docFromHtml, hasCartTags, hasOrderTags, isBuilderBody, readDoc, starters } from './EmailBuilder/blocks';
import { DesignGallery } from './EmailBuilder/DesignGallery';
import { SaveTemplateModal, SavedTemplateStarters } from './EmailTemplates';
import { hasFeature, ProBadge, useUpgrade } from '../pro';
import { useNotices } from './Notices';
import { Skeleton } from './Spinner';
import './composers.scss';

const mergeTagCache = {};

/**
 * Merge tags for a context (GET /merge-tags), cached per context.
 *
 * @param {string} context contact | order | cart.
 * @return {Array} Groups, or [] while loading.
 */
export function useMergeTags( context = 'contact' ) {
	const [ groups, setGroups ] = useState( () => ( Array.isArray( mergeTagCache[ context ] ) ? mergeTagCache[ context ] : [] ) );

	useEffect( () => {
		let live = true;
		if ( Array.isArray( mergeTagCache[ context ] ) ) {
			setGroups( mergeTagCache[ context ] );
			return undefined;
		}
		const load = mergeTagCache[ context ] || api.get( '/merge-tags', { context } );
		mergeTagCache[ context ] = load;
		load.then( ( result ) => {
			mergeTagCache[ context ] = Array.isArray( result ) ? result : [];
			if ( live ) {
				setGroups( mergeTagCache[ context ] );
			}
		} ).catch( () => {
			delete mergeTagCache[ context ];
		} );
		return () => {
			live = false;
		};
	}, [ context ] );

	return groups;
}

/** Replace merge tags with their example values, for previews. */
export function fillMergeTags( text, groups ) {
	const examples = {};
	( groups || [] ).forEach( ( group ) => group.tags.forEach( ( tag ) => ( examples[ tag.tag.replace( /[{}]/g, '' ) ] = tag.example ) ) );

	return String( text || '' ).replace( /\{\{\s*([a-z0-9_.]+)(?:\|([^}]*))?\s*\}\}/gi, ( match, key, fallback ) => {
		if ( examples[ key ] !== undefined && examples[ key ] !== '' ) {
			return examples[ key ];
		}
		return fallback !== undefined ? fallback : match;
	} );
}

/** Small "Personalize" dropdown that hands the chosen tag to onInsert. */
export function MergeTagMenu( { groups, onInsert, label } ) {
	if ( ! groups?.length ) {
		return null;
	}

	const items = [];
	groups.forEach( ( group, index ) => {
		if ( index > 0 ) {
			items.push( { divider: true } );
		}
		group.tags.forEach( ( tag ) => items.push( { label: `${ group.group }: ${ tag.label }`, onClick: () => onInsert( tag.tag ) } ) );
	} );

	return (
		<DropdownMenu
			items={ items }
			trigger={ ( { toggle } ) => (
				<button type="button" className="kevlo-merge-menu" onClick={ toggle }>
					{ '{ }' } { label || __( 'Personalize', 'kevlo' ) }
				</button>
			) }
		/>
	);
}

/** Little sketch of a starter layout for the picker. */
function StarterThumb( { id } ) {
	const b = ( config.emailDesign && config.emailDesign.brand_color ) || '#116dff';
	const hero = { announcement: b, sale: '#111827', receipt: b }[ id ];
	return (
		<span className="kevlo-eb-thumb" aria-hidden="true">
			{ hero && <span className="is-hero" style={ { background: hero } } /> }
			<span />
			<span className="is-short" />
			{ id !== 'blank' && <span className="is-button" style={ { background: b } } /> }
		</span>
	);
}

/**
 * Custom HTML: a code box with helpers that insert at the cursor. The code
 * is sent as written (see KEVLO_Email_Template::custom_document()).
 */
function HtmlCodeEditor( { body, onChange, groups, links } ) {
	const box = useRef( null );
	const code = customCode( body );

	const insert = ( text ) => {
		const el = box.current;
		const at = el ? el.selectionStart : code.length;
		const end = el ? el.selectionEnd : code.length;
		onChange( customBody( code.slice( 0, at ) + text + code.slice( end ) ) );
		if ( el ) {
			window.requestAnimationFrame( () => {
				el.focus();
				el.selectionStart = el.selectionEnd = at + text.length;
			} );
		}
	};

	return (
		<>
			<div className="kevlo-eb-mode">
				<span className="kevlo-help">{ __( 'Custom HTML is sent exactly as written. Your logo, colours and footer from Email design aren’t added.', 'kevlo' ) }</span>
				<span className="kevlo-eb-mode__links">{ links }</span>
			</div>
			<div className="kevlo-code__bar">
				<MergeTagMenu groups={ groups } onInsert={ insert } label={ __( 'Insert merge tag', 'kevlo' ) } />
				<Button size="sm" variant="secondary" onClick={ () => pickImage( ( url ) => insert( url ) ) }>
					{ __( 'Insert image address', 'kevlo' ) }
				</Button>
				<span className="kevlo-code__size">
					{ sprintf( /* translators: %s: size in KB. */ __( '%s KB', 'kevlo' ), ( new Blob( [ code ] ).size / 1024 ).toFixed( 1 ) ) }
				</span>
			</div>
			<textarea
				ref={ box }
				className="kevlo-input kevlo-code"
				value={ code }
				onChange={ ( event ) => onChange( customBody( event.target.value ) ) }
				spellCheck={ false }
				rows={ 22 }
				aria-label={ __( 'Email HTML code', 'kevlo' ) }
				placeholder={ '<!DOCTYPE html>\n<html>\n<body>\n  <table role="presentation" width="600" …>\n' }
			/>
		</>
	);
}

/**
 * Message body: the block builder for emails made with it, the classic
 * rich-text editor otherwise, and a starter picker for a new, empty email.
 */
function EmailBody( { body, onChange, groups, context = 'contact', onAi, aiLocked = false, onPickTemplate, onPickDesign, onSaveTemplate } ) {
	const [ doc, setDoc ] = useState( () => readDoc( body ) );
	const [ classic, setClassic ] = useState( false );
	const [ picking, setPicking ] = useState( false );
	const compiled = useRef( body );
	const hasContent = !! ( body || '' ).trim();

	// A body loaded after mount (or replaced from outside, e.g. by "Write
	// with AI") re-opens in the builder.
	useEffect( () => {
		if ( body !== compiled.current ) {
			compiled.current = body;
			setDoc( readDoc( body ) );
			if ( isBuilderBody( body ) || isCustomBody( body ) ) {
				setPicking( false );
				setClassic( false );
			}
		}
	}, [ body ] );

	const update = ( next ) => {
		const html = compile( next );
		compiled.current = html;
		setDoc( next );
		onChange( html );
	};

	const toClassic = () => {
		// eslint-disable-next-line no-alert
		if ( ! window.confirm( __( 'Switch to the classic editor? Your email keeps its content, but the sections become plain HTML and can’t be edited as blocks any more.', 'kevlo' ) ) ) {
			return;
		}
		const html = ( body || '' ).replace( /<!--\s*kevlo-email-builder:[A-Za-z0-9+/=]*\s*-->\s*/, '' );
		compiled.current = html;
		setDoc( null );
		setClassic( true );
		onChange( html );
	};

	// Picking a layout replaces the email, so check first when there is something to lose.
	const choose = ( apply ) => {
		// eslint-disable-next-line no-alert
		if ( hasContent && ! window.confirm( __( 'Start over with this layout? What’s in the email now will be replaced.', 'kevlo' ) ) ) {
			return;
		}
		setPicking( false );
		apply();
	};

	const changeLayout = (
		<button type="button" className="kevlo-eb__link kevlo-eb-pill" onClick={ () => setPicking( true ) }>
			<Icon name="grip" size={ 13 } /> { __( 'Change layout', 'kevlo' ) }
		</button>
	);

	const aiLink = onAi && (
		<button type="button" className="kevlo-eb__link kevlo-eb__ai-link kevlo-eb-pill" onClick={ onAi }>
			<Icon name="sparkle" size={ 13 } /> { __( 'Write with AI', 'kevlo' ) }
			{ aiLocked && <ProBadge /> }
		</button>
	);

	const saveLink = onSaveTemplate && hasContent && (
		<button type="button" className="kevlo-eb__link kevlo-eb-pill" onClick={ onSaveTemplate }>
			<Icon name="copy" size={ 13 } /> { __( 'Save as template', 'kevlo' ) }
		</button>
	);

	const designLink = config.pages?.settings && (
		<a className="kevlo-eb-pill" href={ `${ config.pages.settings }&tab=email_design` } target="_blank" rel="noreferrer">
			<Icon name="settings" size={ 13 } /> { __( 'Logo, colours & fonts', 'kevlo' ) }
		</a>
	);

	if ( picking || ( ! classic && ! hasContent ) ) {
		return (
			<>
				<div className="kevlo-eb-mode">
					<span className="kevlo-help">{ __( 'Pick a layout to start from — you can change everything.', 'kevlo' ) }</span>
					<span className="kevlo-eb-mode__links">
						{ designLink }
						{ picking && (
							<>
								<button type="button" className="kevlo-eb__link kevlo-eb-pill" onClick={ () => setPicking( false ) }>
									{ __( 'Back to my email', 'kevlo' ) }
								</button>
							</>
						) }
					</span>
				</div>
				{ onPickTemplate && <SavedTemplateStarters onPick={ ( template ) => choose( () => onPickTemplate( template ) ) } /> }
				<div className="kevlo-eb-starters">
					{ onAi && (
						<button type="button" className="kevlo-eb-starters__ai" onClick={ onAi }>
							<span className="kevlo-eb-thumb is-ai" aria-hidden="true">
								<Icon name="sparkle" size={ 26 } />
							</span>
							<strong>
								{ __( 'Write with AI', 'kevlo' ) }
								{ aiLocked && <ProBadge /> }
							</strong>
							<small>{ __( 'Describe it, and your AI chat writes the whole email.', 'kevlo' ) }</small>
						</button>
					) }
					{ starters( hasOrderTags( groups ) ).map( ( starter ) => (
						<button
							type="button"
							key={ starter.id }
							onClick={ () =>
								choose( () => {
									setClassic( false );
									update( starter.doc() );
								} )
							}
						>
							<StarterThumb id={ starter.id } />
							<strong>{ starter.label }</strong>
							<small>{ starter.description }</small>
						</button>
					) ) }
					<button
						type="button"
						onClick={ () =>
							choose( () => {
								compiled.current = '';
								setDoc( null );
								setClassic( true );
								onChange( '' );
							} )
						}
					>
						<span className="kevlo-eb-thumb" aria-hidden="true">
							<span />
							<span />
							<span className="is-short" />
						</span>
						<strong>{ __( 'Plain email', 'kevlo' ) }</strong>
						<small>{ __( 'Just text, like a personal note.', 'kevlo' ) }</small>
					</button>
					<button
						type="button"
						className="kevlo-eb-starters__code"
						onClick={ () =>
							choose( () => {
								compiled.current = customBody( '' );
								setDoc( null );
								setClassic( false );
								onChange( customBody( '' ) );
							} )
						}
					>
						<span className="kevlo-eb-thumb is-code" aria-hidden="true">
							{ '</>' }
						</span>
						<strong>{ __( 'Custom HTML', 'kevlo' ) }</strong>
						<small>{ __( 'Paste a finished design from a designer or AI.', 'kevlo' ) }</small>
					</button>
				</div>
				{ onPickDesign && (
					<DesignGallery
						context={ context }
						hasOrder={ hasOrderTags( groups ) }
						hasCart={ hasCartTags( groups ) }
						onPick={ ( design ) =>
							choose( () => {
								setClassic( false );
								onPickDesign( design );
							} )
						}
					/>
				) }
			</>
		);
	}

	if ( isCustomBody( body ) ) {
		return (
			<HtmlCodeEditor
				body={ body }
				onChange={ ( html ) => {
					compiled.current = html;
					onChange( html );
				} }
				groups={ groups }
				links={
					<>
						{ aiLink }
						{ changeLayout }
						{ saveLink }
					</>
				}
			/>
		);
	}

	if ( doc && isBuilderBody( body ) ) {
		return (
			<>
				<div className="kevlo-eb-mode">
					<span className="kevlo-help">{ __( 'Build your email from sections and blocks. Click a block to edit it.', 'kevlo' ) }</span>
					<span className="kevlo-eb-mode__links">
						{ aiLink }
						{ changeLayout }
						{ saveLink }
						{ designLink }
						<button type="button" className="kevlo-eb__link kevlo-eb-pill" onClick={ toClassic }>
							<Icon name="edit" size={ 13 } /> { __( 'Use classic editor', 'kevlo' ) }
						</button>
					</span>
				</div>
				<EmailBuilder doc={ doc } onChange={ update } mergeTags={ groups } />
			</>
		);
	}

	return (
		<>
			<RichTextEditor value={ body } onChange={ onChange } mergeTags={ groups } minHeight={ 260 } placeholder={ __( 'Write your email…', 'kevlo' ) } />
			<div className="kevlo-eb-mode">
				<span />
				<span className="kevlo-eb-mode__links">
					{ aiLink }
					{ changeLayout }
					{ saveLink }
					{ designLink }
					<button type="button" className="kevlo-eb__link kevlo-eb-pill" onClick={ () => update( docFromHtml( body ) ) }>
						<Icon name="grip" size={ 13 } /> { __( 'Switch to the block builder', 'kevlo' ) }
					</button>
				</span>
			</div>
		</>
	);
}

const DESKTOP_WIDTH = 660; // Above the template's 620px phone breakpoint.
const FRAME_HEIGHT = 520;

/** An element's content width, kept up to date. */
function useWidth( ref ) {
	const [ width, setWidth ] = useState( 0 );
	useEffect( () => {
		const el = ref.current;
		if ( ! el || typeof window.ResizeObserver === 'undefined' ) {
			return undefined;
		}
		const observer = new window.ResizeObserver( ( [ entry ] ) => setWidth( Math.floor( entry.contentRect.width ) ) );
		observer.observe( el );
		return () => observer.disconnect();
	}, [ ref ] );
	return width;
}

/**
 * Email editor: subject, preview text, body (block builder or rich text) and
 * a live preview rendered by the server in the store's email template.
 *
 * @param {Object}   props
 * @param {Object}   props.value    { subject, preheader, body }
 * @param {Function} props.onChange Receives a partial patch.
 * @param {string}   props.context  Merge-tag context.
 * @param {Object}   props.errors   { subject, body } messages.
 * @param {boolean}  props.templates Offer saved email templates and “Save as template”.
 */
export function EmailComposer( { value = {}, onChange, context = 'contact', errors = {}, purpose = 'marketing', templates = true } ) {
	const groups = useMergeTags( context );
	const [ device, setDevice ] = useState( 'desktop' );
	const [ preview, setPreview ] = useState( null );
	const [ previewError, setPreviewError ] = useState( null );
	const [ loading, setLoading ] = useState( false );
	const ticket = useRef( 0 );
	const [ aiOpen, setAiOpen ] = useState( false );
	const { notify } = useNotices();
	const { subject = '', preheader = '', body = '' } = value;
	const [ aiWarnings, setAiWarnings ] = useState( [] );
	const [ saveOpen, setSaveOpen ] = useState( false );
	const upgrade = useUpgrade();
	const aiAvailable = hasFeature( 'ai_writer' );
	const frameRef = useRef( null );
	const frameWidth = useWidth( frameRef );
	// The preview column is narrower than a desktop inbox, which would trip
	// the email's phone layout; render at desktop width and shrink to fit.
	const scale = device === 'desktop' && frameWidth > 0 && frameWidth < DESKTOP_WIDTH ? frameWidth / DESKTOP_WIDTH : 1;
	const { images: imagesToChoose, blanks } = useMemo( () => unfinished( { subject, preheader, body } ), [ subject, preheader, body ] );
	const custom = isCustomBody( body );
	const removeEmptyImages = () => onChange( { body: custom ? removeNeededImages( body ) : compile( dropEmptyImages( readDoc( body ) ) ) } );
	const chooseNeeded = ( index ) => pickImage( ( url ) => onChange( { body: fillNeededImage( body, index, url ) } ) );
	const footer = custom && purpose === 'marketing' ? customFooterNotes( body ) : null;

	const applyAi = ( result ) => {
		onChange( {
			subject: result.subject || subject,
			preheader: result.preheader || preheader,
			body: result.body ?? compile( result.doc ),
		} );
		setAiOpen( false );
		setAiWarnings( result.warnings );
		notify( importSummary( result ) );
	};

	// An email your AI wrote through the AI connector: build it on first open,
	// with the same checks as a pasted reply.
	const draftReply = aiDraftReply( body );
	useEffect( () => {
		if ( null === draftReply ) {
			return;
		}
		try {
			applyAi( importAiEmail( draftReply ) );
		} catch ( err ) {
			onChange( { body: '' } );
			notify( err.message, 'error' );
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ draftReply ] );

	// A design fills in the subject and preview text too, unless they're written already.
	const applyDesign = ( design ) => {
		onChange( {
			subject: subject.trim() ? subject : design.subject,
			preheader: preheader.trim() ? preheader : design.preheader,
			body: compile( design.doc() ),
		} );
	};

	const applyTemplate = ( template ) => {
		onChange( {
			subject: template.subject || subject,
			preheader: template.preheader || preheader,
			body: template.body,
		} );
		api.post( `/email-templates/${ template.id }/used` ).catch( () => {} );
		notify( sprintf( /* translators: %s: template name. */ __( 'Started from “%s”. Changes here only affect this email.', 'kevlo' ), template.name ) );
	};

	const todo = [
		...imagesToChoose.map( ( hint, index ) =>
			custom ? (
				<>
					{ sprintf( /* translators: %s: what the image should show. */ __( 'Choose an image: %s', 'kevlo' ), hint ) }{ ' ' }
					<Button variant="link" size="sm" onClick={ () => chooseNeeded( index ) }>
						{ __( 'Choose…', 'kevlo' ) }
					</Button>
				</>
			) : (
				sprintf( /* translators: %s: what the image should show. */ __( 'Choose an image: %s (open the image block marked “Choose an image”; until then it’s left out)', 'kevlo' ), hint )
			)
		),
		...blanks.map( ( blank ) => sprintf( /* translators: %s: a placeholder like [END DATE]. */ __( 'Replace %s with the real detail', 'kevlo' ), blank ) ),
		...aiWarnings,
	];

	useEffect( () => {
		const mine = ++ticket.current;
		setLoading( true );
		const timer = setTimeout( () => {
			api.post( '/email/preview', { subject, preheader, body, context_type: context, purpose } )
				.then( ( result ) => {
					if ( mine === ticket.current ) {
						setPreview( result );
						setPreviewError( null );
					}
				} )
				.catch( ( error ) => mine === ticket.current && setPreviewError( error.message ) )
				.finally( () => mine === ticket.current && setLoading( false ) );
		}, 600 );
		return () => clearTimeout( timer );
	}, [ subject, preheader, body, context, purpose ] );

	const [ buttonOpen, setButtonOpen ] = useState( false );
	const insertButton = ( button ) => {
		setButtonOpen( false );
		onChange( { body: `${ body || '' }${ linkHtml( button ) }` } );
	};

	return (
		<div className="kevlo-composer">
			<div className="kevlo-composer__editor">
				<Field label={ __( 'Subject line', 'kevlo' ) } required error={ errors.subject }>
					{ ( id ) => (
						<div className="kevlo-composer__line">
							<TextInput id={ id } value={ subject } onChange={ ( v ) => onChange( { subject: v } ) } placeholder={ __( 'e.g. You left something in your cart', 'kevlo' ) } />
							<MergeTagMenu groups={ groups } onInsert={ ( tag ) => onChange( { subject: `${ subject }${ tag }` } ) } />
						</div>
					) }
				</Field>
				<Field label={ __( 'Preview text', 'kevlo' ) } help={ __( 'Shown after the subject in most inboxes. Keep it short and inviting.', 'kevlo' ) }>
					{ ( id ) => (
						<div className="kevlo-composer__line">
							<TextInput id={ id } value={ preheader } onChange={ ( v ) => onChange( { preheader: v } ) } placeholder={ __( 'e.g. We saved it for you — 10% off inside', 'kevlo' ) } />
							<MergeTagMenu groups={ groups } onInsert={ ( tag ) => onChange( { preheader: `${ preheader }${ tag }` } ) } />
						</div>
					) }
				</Field>
				<Field label={ __( 'Message', 'kevlo' ) } required error={ errors.body }>
					<EmailBody body={ body } onChange={ ( v ) => onChange( { body: v } ) } groups={ groups } context={ context } onPickDesign={ applyDesign } onAi={ () => ( aiAvailable ? setAiOpen( true ) : upgrade( 'ai_writer' ) ) } aiLocked={ ! aiAvailable } onPickTemplate={ templates ? applyTemplate : null } onSaveTemplate={ templates ? () => setSaveOpen( true ) : null } />
				</Field>
				{ footer && ( ! footer.unsubscribe || ! footer.address ) && customCode( body ).trim() && (
					<Callout tone="info" title={ __( 'Footer check', 'kevlo' ) }>
						<ul className="kevlo-ai__todo">
							{ ! footer.unsubscribe && <li>{ __( 'No {{links.unsubscribe_url}} link in your code, so a small footer with an unsubscribe link and your address is added at the bottom. Add the link to your own footer to control how it looks.', 'kevlo' ) }</li> }
							{ footer.unsubscribe && ! footer.address && <li>{ __( 'Add your postal address with {{shop.address}}: US law (CAN-SPAM) requires it in marketing email. A PO Box is fine.', 'kevlo' ) }</li> }
						</ul>
					</Callout>
				) }
				{ todo.length > 0 && (
					<Callout
						tone="warning"
						title={ __( 'Before you send', 'kevlo' ) }
						action={
							<span className="kevlo-ai__todo-actions">
								{ imagesToChoose.length > 0 && (
									<Button variant="link" size="sm" onClick={ removeEmptyImages }>
										{ _n( 'Remove the empty image', 'Remove the empty images', imagesToChoose.length, 'kevlo' ) }
									</Button>
								) }
								{ aiWarnings.length > 0 && (
									<Button variant="link" size="sm" onClick={ () => setAiWarnings( [] ) }>
										{ __( 'Dismiss notes', 'kevlo' ) }
									</Button>
								) }
							</span>
						}
					>
						<ul className="kevlo-ai__todo">
							{ todo.map( ( item, i ) => <li key={ i }>{ item }</li> ) }
						</ul>
						{ ( imagesToChoose.length > 0 || blanks.length > 0 ) && <p className="kevlo-ai__todo-note">{ __( 'It can’t be sent or switched on until the images and [PLACEHOLDERS] are sorted. Drafts still save.', 'kevlo' ) }</p> }
					</Callout>
				) }
				<SaveTemplateModal open={ saveOpen } onClose={ () => setSaveOpen( false ) } value={ { subject, preheader, body } } context={ context } />
				{ aiAvailable && <AiWriter open={ aiOpen } onClose={ () => setAiOpen( false ) } context={ context } purpose={ purpose } onImport={ applyAi } replacing={ !! ( custom ? customCode( body ) : body || '' ).trim() } defaultFormat={ custom ? 'html' : 'blocks' } /> }
				{ ! isBuilderBody( body ) && ! custom && ( body || '' ).trim() && <div className="kevlo-composer__hint">
					<Icon name="info" size={ 14 } />
					<span>
						{ __( 'Click any link to see where it goes.', 'kevlo' ) }{ ' ' }
						{ purpose === 'transactional' ? __( 'Your store footer is added automatically. Order emails have no unsubscribe link.', 'kevlo' ) : __( 'An unsubscribe link and your store footer are added automatically.', 'kevlo' ) }
					</span>
					<Button variant="link" size="sm" onClick={ () => setButtonOpen( true ) }>
						{ __( 'Insert a button', 'kevlo' ) }
					</Button>
				</div> }
				<LinkModal open={ buttonOpen } value={ { text: '', url: '{{shop.url}}', button: true } } mergeTags={ groups } onClose={ () => setButtonOpen( false ) } onSave={ insertButton } />
			</div>
			<div className="kevlo-composer__preview">
				<div className="kevlo-composer__preview-bar">
					<strong>{ __( 'Live preview', 'kevlo' ) }</strong>
					{ loading && <span className="kevlo-composer__updating">{ __( 'Updating…', 'kevlo' ) }</span> }
					<Segmented
						value={ device }
						onChange={ setDevice }
						options={ [
							{ value: 'desktop', label: __( 'Desktop', 'kevlo' ) },
							{ value: 'mobile', label: __( 'Mobile', 'kevlo' ) },
						] }
					/>
				</div>
				{ preview?.unknown_tags?.length > 0 && (
					<Callout tone="warning" title={ __( 'Some merge tags were not recognised', 'kevlo' ) }>
						{ sprintf(
							/* translators: %s: list of merge tags. */
							__( 'Check the spelling of %s — unrecognised tags are left out of the email.', 'kevlo' ),
							preview.unknown_tags.join( ', ' )
						) }
					</Callout>
				) }
				{ previewError && <Callout tone="error">{ previewError }</Callout> }
				<div className="kevlo-composer__inbox">
					<span className="kevlo-composer__inbox-subject">{ preview?.subject || subject || __( '(no subject yet)', 'kevlo' ) }</span>
					<span className="kevlo-composer__inbox-pre">{ fillMergeTags( preheader, groups ) }</span>
				</div>
				<div className={ `kevlo-composer__frame is-${ device }` } ref={ frameRef } style={ scale < 1 ? { height: FRAME_HEIGHT } : undefined }>
					{ preview ? (
						<iframe
							title={ __( 'Email preview', 'kevlo' ) }
							srcDoc={ preview.html }
							sandbox="allow-same-origin"
							style={ scale < 1 ? { width: DESKTOP_WIDTH, height: FRAME_HEIGHT / scale, transform: `scale(${ scale })`, transformOrigin: '0 0' } : undefined }
						/>
					) : (
						<div className="kevlo-composer__frame-loading">
							<Skeleton height={ 18 } width="60%" />
							<Skeleton height={ 12 } />
							<Skeleton height={ 12 } width="85%" />
						</div>
					) }
				</div>
				<p className="kevlo-composer__sample">{ __( 'Shown with sample data. Real emails use each customer’s details.', 'kevlo' ) }</p>
			</div>
		</div>
	);
}

/**
 * SMS editor with segment counter, opt-out note and a phone-bubble preview.
 */
export function SmsComposer( { value, onChange, context = 'contact', purpose = 'marketing', error, label } ) {
	const groups = useMergeTags( context );
	const text = value || '';

	return (
		<div className="kevlo-sms-composer">
			<Field label={ label || __( 'Message', 'kevlo' ) } required error={ error }>
				<PlainTextEditor value={ text } onChange={ onChange } mergeTags={ groups } showSegments rows={ 5 } placeholder={ __( 'Hi {{contact.first_name|there}}, …', 'kevlo' ) } />
			</Field>
			<p className="kevlo-help">
				<Icon name="shield" size={ 14 } />
				{ purpose === 'transactional'
					? __( 'Order and account updates go to anyone with a phone number who hasn’t texted STOP.', 'kevlo' )
					: __( 'Marketing texts only go to people who agreed to receive them. “Reply STOP to opt out” is added for you when required, so you don’t need to type it.', 'kevlo' ) }
			</p>
			{ text.trim() && (
				<div className="kevlo-phone-preview" aria-label={ __( 'Text message preview', 'kevlo' ) }>
					<span className="kevlo-phone-preview__bubble">{ fillMergeTags( text, groups ) }</span>
				</div>
			) }
		</div>
	);
}

function TemplateBody( { text } ) {
	const parts = String( text || '' ).split( /(\{\{\d+\}\})/g );
	return (
		<p className="kevlo-wa-body">
			{ parts.map( ( part, index ) => ( /^\{\{\d+\}\}$/.test( part ) ? <mark key={ index }>{ part }</mark> : part ) ) }
		</p>
	);
}

/**
 * WhatsApp template picker: choose an approved template and map each
 * {{1}}, {{2}}… variable to a merge tag or fixed text.
 *
 * value: { name, language, variables: [] }
 */
export function WhatsAppTemplatePicker( { value, onChange, context = 'contact', error } ) {
	const groups = useMergeTags( context );
	const channel = ( config.allChannels || [] ).find( ( item ) => item.id === 'whatsapp' );
	const connected = !! channel?.enabled;
	const [ state, setState ] = useState( { loading: connected, error: null, items: [] } );
	const [ refreshing, setRefreshing ] = useState( false );
	const current = value && typeof value === 'object' ? value : { name: '', language: 'en_US', variables: [] };
	const settingsUrl = pageUrl( 'settings', { tab: 'whatsapp' } );

	const load = ( refresh = false ) => {
		const request = refresh ? api.post( '/whatsapp/templates/refresh' ).then( () => api.get( '/whatsapp/templates' ) ) : api.get( '/whatsapp/templates' );
		setRefreshing( refresh );
		return request
			.then( ( items ) => setState( { loading: false, error: null, items: Array.isArray( items ) ? items : items?.items || [] } ) )
			.catch( ( err ) => setState( { loading: false, error: err, items: [] } ) )
			.finally( () => setRefreshing( false ) );
	};

	useEffect( () => {
		if ( connected ) {
			load();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ connected ] );

	const keyOf = ( template ) => `${ template.name }::${ template.language }`;
	const selected = useMemo( () => state.items.find( ( item ) => item.name === current.name && ( ! current.language || item.language === current.language ) ), [ state.items, current.name, current.language ] );

	if ( ! connected ) {
		return (
			<Callout tone="info" title={ __( 'WhatsApp isn’t connected yet', 'kevlo' ) } action={ <Button size="sm" href={ settingsUrl }>{ __( 'Connect WhatsApp', 'kevlo' ) }</Button> }>
				{ __( 'Connect your WhatsApp Business account in Settings, then pick one of your approved message templates here.', 'kevlo' ) }
			</Callout>
		);
	}

	if ( state.loading ) {
		return <Skeleton height={ 80 } radius={ 10 } />;
	}

	if ( state.error ) {
		return (
			<Callout tone="warning" title={ __( 'We couldn’t load your WhatsApp templates', 'kevlo' ) } action={ <Button size="sm" href={ settingsUrl }>{ __( 'Open WhatsApp settings', 'kevlo' ) }</Button> }>
				{ state.error.message }{ ' ' }
				<Button variant="link" size="sm" onClick={ () => load( true ) } busy={ refreshing }>
					{ __( 'Try again', 'kevlo' ) }
				</Button>
			</Callout>
		);
	}

	if ( ! state.items.length ) {
		return (
			<Callout tone="info" title={ __( 'No approved templates yet', 'kevlo' ) } action={ <Button size="sm" busy={ refreshing } onClick={ () => load( true ) }>{ __( 'Check again', 'kevlo' ) }</Button> }>
				{ __( 'WhatsApp only allows businesses to start conversations with templates that Meta has approved. Create one in WhatsApp Manager — approval usually takes a few minutes — then check again.', 'kevlo' ) }
			</Callout>
		);
	}

	const count = selected?.variables_count || 0;
	const variables = Array.from( { length: count }, ( _, i ) => current.variables?.[ i ] ?? '' );
	const setVariable = ( index, text ) => onChange( { ...current, variables: variables.map( ( v, i ) => ( i === index ? text : v ) ) } );

	return (
		<div className="kevlo-wa-picker">
			<Field label={ __( 'Template', 'kevlo' ) } required error={ error }>
				<div className="kevlo-composer__line">
					<Select
						value={ selected ? keyOf( selected ) : '' }
						placeholder={ __( 'Choose an approved template…', 'kevlo' ) }
						options={ state.items.map( ( item ) => ( { value: keyOf( item ), label: `${ item.name } (${ item.language }) — ${ item.category || '' }` } ) ) }
						onChange={ ( key ) => {
							const template = state.items.find( ( item ) => keyOf( item ) === key );
							onChange( template ? { name: template.name, language: template.language, variables: Array.from( { length: template.variables_count || 0 }, () => '' ) } : { name: '', language: 'en_US', variables: [] } );
						} }
					/>
					<Button variant="ghost" size="sm" icon={ <Icon name="refresh" size={ 14 } /> } busy={ refreshing } onClick={ () => load( true ) }>
						{ __( 'Refresh', 'kevlo' ) }
					</Button>
				</div>
			</Field>
			{ current.name && ! selected && (
				<Callout tone="warning">
					{ sprintf(
						/* translators: %s: template name. */
						__( 'The template “%s” is no longer approved or was deleted. Choose another one.', 'kevlo' ),
						current.name
					) }
				</Callout>
			) }
			{ selected && (
				<>
					<div className="kevlo-wa-preview">
						<TemplateBody text={ selected.body_text } />
					</div>
					{ count > 0 && (
						<div className="kevlo-wa-vars">
							<p className="kevlo-help">
								{ sprintf(
									/* translators: %d: number of variables. */
									_n( 'This template has %d blank to fill in. Choose what goes in it for each customer.', 'This template has %d blanks to fill in. Choose what goes in each one for each customer.', count, 'kevlo' ),
									count
								) }
							</p>
							{ variables.map( ( text, index ) => (
								<Field key={ index } label={ `{{${ index + 1 }}}` } inline>
									<div className="kevlo-composer__line">
										<TextInput value={ text } onChange={ ( v ) => setVariable( index, v ) } placeholder={ __( 'Text or a merge tag', 'kevlo' ) } />
										<MergeTagMenu groups={ groups } label={ __( 'Insert', 'kevlo' ) } onInsert={ ( tag ) => setVariable( index, `${ text }${ tag }` ) } />
									</div>
								</Field>
							) ) }
						</div>
					) }
				</>
			) }
		</div>
	);
}
