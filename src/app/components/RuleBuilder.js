/**
 * Visual builder for the shared rule format (segments, automation conditions,
 * trigger filters, campaign audiences):
 *
 *   { match: 'all'|'any', rules: [ { field, op, value } | group ] }
 *
 *   <RuleBuilder value={ rules } onChange={ setRules } scope="order" />
 *
 * Field metadata comes from GET /segments/fields?scope=… (contact, order, cart),
 * or another path (fieldsPath: Kevlo Cart's and Kevlo Checkout's offer
 * conditions, /rules/fields).
 * Each operator declares the input it needs (`value`): text, none, list, days,
 * date, date_range, number, range, purchase.
 */
import { useMemo } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { useApi } from '../api';
import config from '../config';
import { Button, IconButton } from './Button';
import { NumberInput, Select, TextInput } from './Form';
import { Icon } from './Icon';
import { LookupSelect } from './LookupSelect';
import { Skeleton } from './Spinner';

export const EMPTY_RULES = { match: 'all', rules: [] };

const isGroup = ( rule ) => rule && Array.isArray( rule.rules );

function defaultValue( kind ) {
	switch ( kind ) {
		case 'none':
			return null;
		case 'list':
			return [];
		case 'range':
		case 'date_range':
			return [ '', '' ];
		case 'purchase':
			return { ids: [] };
		case 'days':
			return 30;
		default:
			return '';
	}
}

function ValueInput( { field, operator, value, onChange } ) {
	const kind = operator?.value || 'text';
	const money = field.type === 'money';
	const prefix = money ? config.currency?.symbol || '$' : undefined;

	switch ( kind ) {
		case 'none':
			return null;
		case 'number':
			return <NumberInput value={ value } onChange={ onChange } prefix={ prefix } min={ 0 } step={ money ? 0.01 : 1 } />;
		case 'range':
			return (
				<span className="kevlo-rule__pair">
					<NumberInput value={ value?.[ 0 ] } onChange={ ( v ) => onChange( [ v, value?.[ 1 ] ?? '' ] ) } prefix={ prefix } />
					<span>{ __( 'and', 'kevlo' ) }</span>
					<NumberInput value={ value?.[ 1 ] } onChange={ ( v ) => onChange( [ value?.[ 0 ] ?? '', v ] ) } prefix={ prefix } />
				</span>
			);
		case 'days':
			return <NumberInput value={ value } onChange={ onChange } min={ 0 } suffix={ __( 'days', 'kevlo' ) } />;
		case 'date':
			return <input type="date" className="kevlo-input" value={ value || '' } onChange={ ( event ) => onChange( event.target.value ) } />;
		case 'date_range':
			return (
				<span className="kevlo-rule__pair">
					<input type="date" className="kevlo-input" value={ value?.[ 0 ] || '' } onChange={ ( event ) => onChange( [ event.target.value, value?.[ 1 ] || '' ] ) } />
					<span>{ __( 'and', 'kevlo' ) }</span>
					<input type="date" className="kevlo-input" value={ value?.[ 1 ] || '' } onChange={ ( event ) => onChange( [ value?.[ 0 ] || '', event.target.value ] ) } />
				</span>
			);
		case 'list':
			if ( field.lookup ) {
				return <LookupSelect lookup={ field.lookup } value={ value || [] } onChange={ onChange } />;
			}
			return (
				<select
					className="kevlo-input kevlo-rule__multi"
					multiple
					value={ ( value || [] ).map( String ) }
					onChange={ ( event ) => onChange( Array.from( event.target.selectedOptions ).map( ( option ) => option.value ) ) }
				>
					{ ( field.options || [] ).map( ( option ) => (
						<option key={ option.value } value={ option.value }>
							{ option.label }
						</option>
					) ) }
				</select>
			);
		case 'purchase': {
			const current = value && typeof value === 'object' && ! Array.isArray( value ) ? value : { ids: [] };
			const set = ( patch ) => onChange( { ...current, ...patch } );
			return (
				<span className="kevlo-rule__purchase">
					<LookupSelect lookup={ field.lookup || 'products' } value={ current.ids || [] } onChange={ ( ids ) => set( { ids } ) } />
					<span className="kevlo-rule__purchase-extra">
						<NumberInput value={ current.min_quantity ?? '' } onChange={ ( v ) => set( { min_quantity: v || undefined } ) } prefix={ __( 'at least', 'kevlo' ) } suffix={ __( 'items', 'kevlo' ) } min={ 1 } />
						<NumberInput value={ current.within_days ?? '' } onChange={ ( v ) => set( { within_days: v || undefined } ) } prefix={ __( 'in the last', 'kevlo' ) } suffix={ __( 'days', 'kevlo' ) } min={ 1 } />
					</span>
				</span>
			);
		}
		default:
			if ( field.options && field.options.length ) {
				return <Select value={ value } onChange={ onChange } options={ field.options } placeholder={ __( 'Choose…', 'kevlo' ) } />;
			}
			return <TextInput value={ value } onChange={ onChange } placeholder={ field.placeholder } />;
	}
}

function RuleRow( { rule, fieldsById, groups, onChange, onRemove } ) {
	const field = fieldsById[ rule.field ];
	const operator = field?.operators.find( ( op ) => op.id === rule.op ) || field?.operators[ 0 ];

	const pickField = ( id ) => {
		const next = fieldsById[ id ];
		const op = next?.operators[ 0 ];
		onChange( { field: id, op: op?.id, value: defaultValue( op?.value ) } );
	};

	const pickOperator = ( id ) => {
		const op = field.operators.find( ( item ) => item.id === id );
		onChange( { ...rule, op: id, value: op?.value === operator?.value ? rule.value : defaultValue( op?.value ) } );
	};

	return (
		<div className="kevlo-rule">
			<div className="kevlo-rule__inputs">
				<Select
					value={ rule.field }
					onChange={ pickField }
					placeholder={ __( 'Choose a condition…', 'kevlo' ) }
					options={ groups.map( ( group ) => ( {
						label: group.label,
						options: group.fields.map( ( item ) => ( { value: item.id, label: item.label } ) ),
					} ) ) }
				/>
				{ field && (
					<Select value={ operator?.id } onChange={ pickOperator } options={ field.operators.map( ( op ) => ( { value: op.id, label: op.label } ) ) } />
				) }
				{ field && <ValueInput field={ field } operator={ operator } value={ rule.value } onChange={ ( value ) => onChange( { ...rule, value } ) } /> }
			</div>
			<IconButton label={ __( 'Remove condition', 'kevlo' ) } icon={ <Icon name="trash" size={ 16 } /> } onClick={ onRemove } />
			{ field?.help && <p className="kevlo-rule__help">{ field.help }</p> }
		</div>
	);
}

function Group( { group, depth, maxDepth, fieldsById, groups, onChange, onRemove, title, empty } ) {
	const rules = group.rules || [];

	const update = ( index, next ) => onChange( { ...group, rules: rules.map( ( rule, i ) => ( i === index ? next : rule ) ) } );
	const remove = ( index ) => onChange( { ...group, rules: rules.filter( ( _, i ) => i !== index ) } );
	const addRule = () => onChange( { ...group, rules: [ ...rules, { field: '', op: '', value: '' } ] } );
	const addGroup = () => onChange( { ...group, rules: [ ...rules, { match: group.match === 'all' ? 'any' : 'all', rules: [ { field: '', op: '', value: '' } ] } ] } );

	return (
		<div className={ `kevlo-rule-group is-depth-${ depth }` }>
			<div className="kevlo-rule-group__head">
				<span>{ depth === 0 ? title || __( 'Include people who match', 'kevlo' ) : __( 'Match', 'kevlo' ) }</span>
				<Select
					value={ group.match }
					onChange={ ( match ) => onChange( { ...group, match } ) }
					options={ [
						{ value: 'all', label: __( 'all of these', 'kevlo' ) },
						{ value: 'any', label: __( 'any of these', 'kevlo' ) },
					] }
				/>
				{ onRemove && (
					<IconButton label={ __( 'Remove group', 'kevlo' ) } icon={ <Icon name="close" size={ 16 } /> } onClick={ onRemove } />
				) }
			</div>

			{ ! rules.length && depth === 0 && <p className="kevlo-rule-group__empty">{ empty || __( 'No conditions yet — this matches everyone.', 'kevlo' ) }</p> }

			{ rules.map( ( rule, index ) => (
				<div key={ index } className="kevlo-rule-group__item">
					{ index > 0 && <span className="kevlo-rule-group__joiner">{ group.match === 'all' ? __( 'and', 'kevlo' ) : __( 'or', 'kevlo' ) }</span> }
					{ isGroup( rule ) ? (
						<Group group={ rule } depth={ depth + 1 } maxDepth={ maxDepth } fieldsById={ fieldsById } groups={ groups } onChange={ ( next ) => update( index, next ) } onRemove={ () => remove( index ) } />
					) : (
						<RuleRow rule={ rule } fieldsById={ fieldsById } groups={ groups } onChange={ ( next ) => update( index, next ) } onRemove={ () => remove( index ) } />
					) }
				</div>
			) ) }

			<div className="kevlo-rule-group__actions">
				<Button variant="ghost" size="sm" icon={ <Icon name="plus" size={ 14 } /> } onClick={ addRule }>
					{ __( 'Add condition', 'kevlo' ) }
				</Button>
				{ depth < maxDepth && (
					<Button variant="ghost" size="sm" icon={ <Icon name="split" size={ 14 } /> } onClick={ addGroup }>
						{ __( 'Add group', 'kevlo' ) }
					</Button>
				) }
			</div>
		</div>
	);
}

export function RuleBuilder( { value, onChange, scope = 'contact', maxDepth = 2, fieldsPath = '/segments/fields', title, empty } ) {
	const { data, loading } = useApi( fieldsPath, fieldsPath === '/segments/fields' ? { scope } : {} );
	const groups = useMemo( () => ( data?.groups || [] ).filter( ( group ) => group.fields?.length ), [ data ] );
	const fieldsById = useMemo( () => {
		const map = {};
		groups.forEach( ( group ) => group.fields.forEach( ( field ) => ( map[ field.id ] = field ) ) );
		return map;
	}, [ groups ] );

	if ( loading && ! data ) {
		return <Skeleton height={ 80 } radius={ 10 } />;
	}

	const tree = isGroup( value ) ? value : EMPTY_RULES;

	return (
		<div className="kevlo-rule-builder">
			<Group group={ tree } depth={ 0 } maxDepth={ maxDepth } fieldsById={ fieldsById } groups={ groups } onChange={ onChange } title={ title } empty={ empty } />
		</div>
	);
}

/**
 * Drop half-filled rows (no field chosen) before saving.
 *
 * @param {Object} tree Rules.
 * @return {Object} Clean rules.
 */
export function cleanRules( tree ) {
	if ( ! isGroup( tree ) ) {
		return EMPTY_RULES;
	}
	return {
		match: tree.match === 'any' ? 'any' : 'all',
		rules: tree.rules.map( ( rule ) => ( isGroup( rule ) ? cleanRules( rule ) : rule ) ).filter( ( rule ) => ( isGroup( rule ) ? rule.rules.length : rule.field && rule.op ) ),
	};
}
