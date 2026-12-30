import classnames from 'classnames';
import { useEffect, useState } from '@wordpress/element';

import { initials as toInitials } from '../utils/format';
import { Icon, channelIcon } from './Icon';

/**
 * Status pill. tone: neutral | blue | green | amber | red | purple.
 */
export function Badge( { tone = 'neutral', dot = false, children, className } ) {
	return (
		<span className={ classnames( 'kevlo-badge', `is-${ tone }`, className ) }>
			{ dot && <span className="kevlo-badge__dot" /> }
			{ children }
		</span>
	);
}

const STATUS_TONES = {
	active: 'green',
	subscribed: 'green',
	sent: 'green',
	completed: 'blue',
	delivered: 'green',
	converted: 'purple',
	draft: 'neutral',
	paused: 'amber',
	scheduled: 'blue',
	sending: 'blue',
	waiting: 'blue',
	pending: 'amber',
	unsubscribed: 'red',
	failed: 'red',
	bounced: 'red',
	cancelled: 'neutral',
	exited: 'neutral',
	skipped: 'neutral',
	none: 'neutral',
	archived: 'neutral',
};

/** Badge whose colour follows a well-known status string. */
export function StatusBadge( { status, label } ) {
	return (
		<Badge tone={ STATUS_TONES[ status ] || 'neutral' } dot>
			{ label || ( status ? status.charAt( 0 ).toUpperCase() + status.slice( 1 ) : '—' ) }
		</Badge>
	);
}

/** Coloured tag chip, optionally removable. */
export function Tag( { name, color = '#116dff', onRemove } ) {
	return (
		<span className="kevlo-tag" style={ { '--kevlo-tag': color } }>
			{ name }
			{ onRemove && (
				<button type="button" onClick={ onRemove } aria-label={ `Remove ${ name }` }>
					<Icon name="close" size={ 12 } />
				</button>
			) }
		</span>
	);
}

const CHANNEL_COLORS = { email: '#116dff', sms: '#25d366', whatsapp: '#128c7e', facebook: '#0866ff', chat: '#6b46ff' };

/** Small channel chip with icon. */
export function ChannelBadge( { channel, label } ) {
	return (
		<span className="kevlo-channel-badge" style={ { '--kevlo-chan': CHANNEL_COLORS[ channel ] || '#868aa5' } }>
			<Icon name={ channelIcon( channel ) } size={ 13 } />
			{ label || channel }
		</span>
	);
}

/** Round avatar: image when available, initials otherwise. */
export function Avatar( { name, src, size = 36 } ) {
	// Fall back to initials when the image cannot load (offline Gravatar, 404).
	const [ broken, setBroken ] = useState( false );

	useEffect( () => setBroken( false ), [ src ] );

	return (
		<span className="kevlo-avatar" style={ { width: size, height: size, fontSize: Math.round( size * 0.38 ) } }>
			{ src && ! broken ? <img src={ src } alt="" onError={ () => setBroken( true ) } /> : toInitials( name ) }
		</span>
	);
}
