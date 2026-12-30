/**
 * Saved email templates, shared by the email composer (automation steps,
 * campaigns) and the Templates screen.
 *
 * A template is copied into the email that uses it. Editing the template
 * later never changes emails that already use it.
 */
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { api } from '../api';
import { Button } from './Button';
import { Field, TextInput } from './Form';
import { Icon } from './Icon';
import { Modal } from './Overlay';
import { useNotices } from './Notices';

let cache = null;
const subscribers = new Set();

function publish( items ) {
	cache = items;
	subscribers.forEach( ( fn ) => fn( items ) );
}

/** Reload the shared list (after a save, rename or delete). */
export function refreshEmailTemplates() {
	return api
		.get( '/email-templates' )
		.then( ( data ) => publish( data.items || [] ) )
		.catch( () => publish( cache || [] ) );
}

/**
 * The saved templates, loaded once and shared between composers.
 *
 * @param {boolean} enabled Load only when the list is about to be shown.
 * @return {Array|null} Templates, or null while loading.
 */
export function useEmailTemplates( enabled = true ) {
	const [ items, setItems ] = useState( cache );

	useEffect( () => {
		subscribers.add( setItems );
		if ( enabled && cache === null ) {
			refreshEmailTemplates();
		}
		return () => subscribers.delete( setItems );
	}, [ enabled ] );

	return items;
}

/** Text a saved template's card shows under its name. */
export function templateSummary( template ) {
	return template.subject || __( 'No subject', 'kevlo' );
}

/**
 * The "Your saved emails" row in the layout picker.
 *
 * @param {Object}   props
 * @param {Function} props.onPick Receives the full template.
 */
export function SavedTemplateStarters( { onPick } ) {
	const items = useEmailTemplates( true );

	if ( ! items || ! items.length ) {
		return null;
	}

	return (
		<div className="kevlo-eb-saved">
			<span className="kevlo-eb-saved__title">{ __( 'Your saved emails', 'kevlo' ) }</span>
			<div className="kevlo-eb-starters">
				{ items.map( ( template ) => (
					<button type="button" key={ template.id } onClick={ () => onPick( template ) }>
						<span className="kevlo-eb-thumb is-saved" aria-hidden="true">
							<Icon name="mail" size={ 22 } />
						</span>
						<strong>{ template.name }</strong>
						<small>{ templateSummary( template ) }</small>
					</button>
				) ) }
			</div>
		</div>
	);
}

/**
 * "Save as template" dialog for the email being edited.
 *
 * @param {Object}   props
 * @param {boolean}  props.open
 * @param {Function} props.onClose
 * @param {Object}   props.value   { subject, preheader, body }
 * @param {string}   props.context Merge-tag context: contact | order | cart.
 */
export function SaveTemplateModal( { open, onClose, value, context } ) {
	const { notify } = useNotices();
	const [ name, setName ] = useState( '' );
	const [ busy, setBusy ] = useState( false );

	useEffect( () => {
		if ( open ) {
			setName( value.subject || '' );
		}
	}, [ open ] ); // eslint-disable-line react-hooks/exhaustive-deps

	const save = async () => {
		setBusy( true );
		try {
			const saved = await api.post( '/email-templates', { name, subject: value.subject || '', preheader: value.preheader || '', body: value.body || '', context } );
			await refreshEmailTemplates();
			notify( sprintf( /* translators: %s: template name. */ __( 'Saved “%s” to your email templates', 'kevlo' ), saved.name ) );
			onClose();
		} catch ( err ) {
			notify( err.message, 'error' );
		} finally {
			setBusy( false );
		}
	};

	return (
		<Modal
			open={ open }
			onClose={ onClose }
			title={ __( 'Save as a template', 'kevlo' ) }
			footer={
				<>
					<Button variant="ghost" onClick={ onClose }>
						{ __( 'Cancel', 'kevlo' ) }
					</Button>
					<Button variant="primary" busy={ busy } disabled={ ! name.trim() } onClick={ save }>
						{ __( 'Save template', 'kevlo' ) }
					</Button>
				</>
			}
		>
			<Field label={ __( 'Template name', 'kevlo' ) } help={ __( 'Only your team sees this.', 'kevlo' ) } required>
				{ ( id ) => <TextInput id={ id } value={ name } onChange={ setName } placeholder={ __( 'e.g. Cart reminder with discount', 'kevlo' ) } /> }
			</Field>
			<p className="kevlo-help">
				{ __( 'Saves the subject, preview text and design. Start any automation or campaign email from it under “Change layout”. Each email gets its own copy, so changing the template later doesn’t change emails that already use it.', 'kevlo' ) }
			</p>
		</Modal>
	);
}
