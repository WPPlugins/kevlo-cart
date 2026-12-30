/**
 * "Write with AI": copy a ready-made prompt into any AI chat, paste the
 * reply back, and the email is built as a draft.
 *
 *   <AiWriter open={ open } onClose={ … } context="contact" purpose="marketing" onImport={ ( result ) => … } />
 */
import { useEffect, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import { api } from '../../api';
import { Button } from '../Button';
import { CopyButton } from '../CopyButton';
import { TextArea } from '../Form';
import { Callout } from '../Layout';
import { Modal, Segmented } from '../Overlay';
import { Skeleton } from '../Spinner';
import { importAiEmail, importAiHtml } from './ai';

/*
 * Starting points for the description. The "…" bits are for the store to
 * fill in; anything left vague, the AI marks as a [PLACEHOLDER].
 */
const IDEAS = {
	marketing: [
		{ label: __( 'Sale', 'kevlo' ), text: __( 'Sale: … % off … with code … from … until …. Feature … (or our best sellers). Tone: excited but not pushy.', 'kevlo' ) },
		{ label: __( 'New product', 'kevlo' ), text: __( 'Announce our new …. What makes it special: …. Price: …. Feature it first, then 2 related products. Tone: proud and warm.', 'kevlo' ) },
		{ label: __( 'Back in stock', 'kevlo' ), text: __( '… is back in stock. It sold out last time because …. Stock is limited. Short and to the point, one clear button.', 'kevlo' ) },
		{ label: __( 'Holiday', 'kevlo' ), text: __( '… (holiday) email. Gift ideas under …. Last order date for delivery in time: …. Any offer: …. Tone: festive and helpful.', 'kevlo' ) },
		{ label: __( 'Newsletter', 'kevlo' ), text: __( 'Monthly newsletter: what’s new at the shop (…), one tip about … for our customers, and 3 best sellers. Friendly, like a note from the owner.', 'kevlo' ) },
		{ label: __( 'Win back', 'kevlo' ), text: __( 'For customers who haven’t ordered in a while: we miss you, here’s what’s new (…). Offer: … (or no offer). Tone: warm, no guilt.', 'kevlo' ) },
		{ label: __( 'Thank you / VIP', 'kevlo' ), text: __( 'Thank our best customers for their support. Give them … (early access / a code / a free gift) until …. Tone: personal and grateful.', 'kevlo' ) },
	],
	transactional: [
		{ label: __( 'Order received', 'kevlo' ), text: __( 'Order confirmation: thank them, show the order details and addresses, tell them we’ll email again when it ships (usually within … days). Calm and clear.', 'kevlo' ) },
		{ label: __( 'Shipped', 'kevlo' ), text: __( 'Their order is on its way. Show the order summary, explain delivery takes about … days, and how to reach us if something’s wrong.', 'kevlo' ) },
		{ label: __( 'Completed', 'kevlo' ), text: __( 'Their order is complete. Thank them, show the order details, and add one short tip about using …. No promotions.', 'kevlo' ) },
	],
};

export function AiWriter( { open, onClose, context = 'contact', purpose = 'marketing', onImport, replacing = false, defaultFormat = 'blocks' } ) {
	const [ format, setFormat ] = useState( defaultFormat );
	const [ prompts, setPrompts ] = useState( {} );
	const prompt = prompts[ format ] || null;
	const [ loadError, setLoadError ] = useState( null );
	const [ brief, setBrief ] = useState( '' );
	const [ reply, setReply ] = useState( '' );
	const [ error, setError ] = useState( null );

	useEffect( () => {
		if ( open ) {
			setFormat( defaultFormat );
		}
	}, [ open, defaultFormat ] );

	useEffect( () => {
		if ( ! open || prompt ) {
			return;
		}
		setLoadError( null );
		api.get( '/email/ai-prompt', { context, purpose, format } )
			.then( ( result ) => setPrompts( ( all ) => ( { ...all, [ format ]: result } ) ) )
			.catch( ( err ) => setLoadError( err.message ) );
	}, [ open, prompt, context, purpose, format ] );

	if ( ! open ) {
		return null;
	}

	// The brief, when typed here, replaces the placeholder in the prompt.
	const fullPrompt = prompt ? ( brief.trim() ? prompt.prompt.replace( prompt.placeholder, brief.trim() ) : prompt.prompt ) : '';

	const doImport = () => {
		try {
			const result = format === 'html' ? importAiHtml( reply, purpose !== 'transactional' ) : importAiEmail( reply );
			// eslint-disable-next-line no-alert
			if ( replacing && ! window.confirm( __( 'Replace the email you have now with the AI’s version?', 'kevlo' ) ) ) {
				return;
			}
			setError( null );
			onImport( result );
			setReply( '' );
		} catch ( err ) {
			setError( err.message );
		}
	};

	return (
		<Modal
			open={ open }
			onClose={ onClose }
			size="lg"
			title={ __( 'Write with AI', 'kevlo' ) }
			subtitle={ __( 'Use ChatGPT, Claude, Gemini or any AI chat you like. Nothing is sent anywhere until you paste it yourself.', 'kevlo' ) }
			footer={
				<>
					<Button variant="ghost" onClick={ onClose }>
						{ __( 'Cancel', 'kevlo' ) }
					</Button>
					<Button variant="primary" onClick={ doImport } disabled={ ! reply.trim() }>
						{ __( 'Build my email', 'kevlo' ) }
					</Button>
				</>
			}
		>
			<div className="kevlo-ai">
				<div className="kevlo-ai__format">
					<Segmented
						value={ format }
						onChange={ ( v ) => {
							setFormat( v );
							setError( null );
						} }
						options={ [
							{ value: 'blocks', label: __( 'Editable blocks', 'kevlo' ) },
							{ value: 'html', label: __( 'Custom HTML design', 'kevlo' ) },
						] }
					/>
					<p className="kevlo-help">
						{ format === 'html'
							? __( 'The AI hand-codes a fully custom design (any layout, fonts, background images). You edit it as code. Best with ChatGPT or Claude on their stronger models.', 'kevlo' )
							: __( 'The AI fills in our block builder, so anyone can edit the email afterwards without touching code.', 'kevlo' ) }
					</p>
				</div>
				<section className="kevlo-ai__step">
					<h3>
						<span className="kevlo-ai__num">1</span> { __( 'Describe the email', 'kevlo' ) }
					</h3>
					<div className="kevlo-ai__ideas" role="group" aria-label={ __( 'Start from an idea', 'kevlo' ) }>
						<span>{ __( 'Start from:', 'kevlo' ) }</span>
						{ ( IDEAS[ purpose ] || IDEAS.marketing ).map( ( idea ) => (
							<button
								type="button"
								key={ idea.label }
								className="kevlo-ai__idea"
								onClick={ () => {
									// eslint-disable-next-line no-alert
									if ( brief.trim() && ! window.confirm( __( 'Replace what you’ve written with this idea?', 'kevlo' ) ) ) {
										return;
									}
									setBrief( idea.text );
								} }
							>
								{ idea.label }
							</button>
						) ) }
					</div>
					<TextArea
						rows={ 4 }
						value={ brief }
						onChange={ setBrief }
						placeholder={ __( 'e.g. Black Friday sale: 25% off everything with code BF25 until Sunday midnight. Feature our 3 best sellers. Excited but not pushy.', 'kevlo' ) }
					/>
					<p className="kevlo-help">{ __( 'Fill in the “…” parts. The best results come from saying: what it’s about, any offer or coupon code and its dates, which products to show, and the tone. The AI is told never to invent offers, codes or dates. Anything you leave out comes back as a [PLACEHOLDER] for you to fill in.', 'kevlo' ) }</p>
				</section>

				<section className="kevlo-ai__step">
					<h3>
						<span className="kevlo-ai__num">2</span> { __( 'Copy the prompt into your AI chat', 'kevlo' ) }
					</h3>
					{ loadError && <Callout tone="error">{ loadError }</Callout> }
					{ ! prompt && ! loadError && <Skeleton height={ 60 } radius={ 8 } /> }
					{ prompt && (
						<div className="kevlo-ai__prompt">
							<CopyButton text={ fullPrompt } label={ __( 'Copy prompt', 'kevlo' ) } variant="secondary" size="md" message={ __( 'Prompt copied. Paste it into your AI chat.', 'kevlo' ) } />
							<details>
								<summary>{ __( 'See what’s in it', 'kevlo' ) }</summary>
								<pre>{ fullPrompt }</pre>
							</details>
							<p className="kevlo-help">{ __( 'It tells the AI your store name, the personal details it can use, your products and the format we need back. Your customers’ details are never included.', 'kevlo' ) }</p>
						</div>
					) }
				</section>

				<section className="kevlo-ai__step">
					<h3>
						<span className="kevlo-ai__num">3</span> { __( 'Paste the AI’s reply', 'kevlo' ) }
					</h3>
					<TextArea rows={ 6 } value={ reply } onChange={ ( v ) => { setReply( v ); setError( null ); } } className="kevlo-ai__reply" placeholder={ format === 'html' ? 'Subject: …\nPreview text: …\n```html\n<!DOCTYPE html> …\n```' : '```json\n{ "subject": "…", "sections": [ … ] }\n```' } />
					{ error && <Callout tone="error">{ error }</Callout> }
					<p className="kevlo-help">{ __( 'Paste the whole reply — we find the email in it. It opens as a draft you can edit; nothing is sent.', 'kevlo' ) }</p>
				</section>
			</div>
		</Modal>
	);
}

/** One-line summary after an import. */
export function importSummary( result ) {
	const parts = [ __( 'Your email is ready to review.', 'kevlo' ) ];
	if ( result.images ) {
		parts.push( sprintf( /* translators: %d: number of images. */ _n( 'Choose %d image the AI suggested.', 'Choose the %d images the AI suggested.', result.images, 'kevlo' ), result.images ) );
	}
	if ( result.brackets?.length ) {
		parts.push( sprintf( /* translators: %s: placeholders like [END DATE]. */ __( 'Fill in %s.', 'kevlo' ), result.brackets.join( ', ' ) ) );
	}
	return parts.join( ' ' );
}
