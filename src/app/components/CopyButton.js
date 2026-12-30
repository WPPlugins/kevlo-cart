/**
 * Copies text to the clipboard and confirms with a toast.
 *
 *   <CopyButton text={ cart.recovery_url } label={ __( 'Copy link' ) } />
 */
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { Button } from './Button';
import { Icon } from './Icon';
import { useNotices } from './Notices';

function fallbackCopy( text ) {
	const area = document.createElement( 'textarea' );
	area.value = text;
	area.setAttribute( 'readonly', '' );
	area.style.position = 'fixed';
	area.style.opacity = '0';
	document.body.appendChild( area );
	area.select();
	let ok = false;
	try {
		ok = document.execCommand( 'copy' );
	} catch ( e ) {
		ok = false;
	}
	document.body.removeChild( area );
	return ok;
}

export function CopyButton( { text, label, size = 'sm', variant = 'ghost', message } ) {
	const { notify } = useNotices();
	const [ copied, setCopied ] = useState( false );

	const copy = async ( event ) => {
		event.stopPropagation();
		let ok = false;
		try {
			await window.navigator.clipboard.writeText( text );
			ok = true;
		} catch ( e ) {
			ok = fallbackCopy( text );
		}
		if ( ok ) {
			setCopied( true );
			setTimeout( () => setCopied( false ), 1600 );
			notify( message || __( 'Copied to the clipboard', 'kevlo' ) );
		} else {
			notify( __( 'Your browser blocked copying. Select the text and copy it manually.', 'kevlo' ), 'error' );
		}
	};

	return (
		<Button size={ size } variant={ variant } icon={ <Icon name={ copied ? 'check' : 'copy' } size={ 14 } /> } onClick={ copy } disabled={ ! text }>
			{ label === undefined ? __( 'Copy', 'kevlo' ) : label }
		</Button>
	);
}
