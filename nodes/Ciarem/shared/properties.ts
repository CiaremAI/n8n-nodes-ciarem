import {
	NodeOperationError,
	type IDataObject,
	type IExecuteSingleFunctions,
	type IHttpRequestOptions,
	type INodeProperties,
} from 'n8n-workflow';
import { listAll } from './methods';

type Option = { key: string; label: string };
type Definition = { key: string; label: string; kind: string; options?: Option[] | null };
type Rows = { property?: Array<{ key: string; value: string }> };

const TEXT_KINDS = ['TEXT', 'TEXTAREA', 'EMAIL', 'URL'];
const NUMBER_KINDS = ['NUMBER', 'MONEY'];
const SINGLE_SELECT_KINDS = ['RADIO', 'DROPDOWN'];
const TRUE_WORDS = ['true', 'yes', '1'];
const FALSE_WORDS = ['false', 'no', '0'];

/** The custom property rows shown on Create and Update. */
export const customPropertiesField = (
	displayOptions: INodeProperties['displayOptions'],
): INodeProperties => ({
	displayName: 'Custom Properties',
	name: 'customProperties',
	type: 'fixedCollection',
	typeOptions: { multipleValues: true },
	placeholder: 'Add Property',
	default: {},
	displayOptions,
	options: [
		{
			displayName: 'Property',
			name: 'property',
			values: [
				{
					displayName: 'Property Name or ID',
					name: 'key',
					type: 'options',
					typeOptions: { loadOptionsMethod: 'getContactProperties' },
					default: '',
					description:
						'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				},
				{
					displayName: 'Value',
					name: 'value',
					type: 'string',
					default: '',
					description:
						'Numbers as digits, yes/no properties as true or false, dates as YYYY-MM-DD, several choices separated by commas. Empty clears the value.',
				},
			],
		},
	],
});

/**
 * Turns the Custom Properties rows into the typed values the API expects,
 * reading each property's kind and options from the organization.
 */
export async function sendCustomProperties(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const rows = (this.getNodeParameter('customProperties', {}) as Rows).property ?? [];
	if (!rows.length) return requestOptions;

	const definitions = new Map(
		((await listAll.call(this, '/properties')) as unknown as Definition[]).map((definition) => [
			definition.key,
			definition,
		]),
	);
	const fail = (message: string, description?: string) =>
		new NodeOperationError(this.getNode(), message, {
			itemIndex: this.getItemIndex(),
			description,
		});

	const properties: IDataObject = {};
	for (const { key, value } of rows) {
		const definition = definitions.get(key);
		if (!definition) {
			throw fail(
				`Custom Properties: no contact property with the ID "${key}"`,
				'Choose the property from the list, or use its key as shown in Ciarem.',
			);
		}
		properties[key] = value.trim() === '' ? null : typedValue(definition, value.trim(), fail);
	}

	requestOptions.body = { ...(requestOptions.body as IDataObject), properties };
	return requestOptions;
}

function typedValue(
	definition: Definition,
	value: string,
	fail: (message: string, description?: string) => Error,
): IDataObject {
	const { kind, label } = definition;
	const invalid = (expected: string) =>
		fail(`Custom Properties: "${value}" is not a valid value for ${label}`, expected);

	if (TEXT_KINDS.includes(kind)) return { kind, value_text: value };
	if (NUMBER_KINDS.includes(kind)) {
		const number = Number(value);
		if (!Number.isFinite(number)) throw invalid('Use digits, with a dot for decimals.');
		return { kind, value_number: number };
	}
	if (kind === 'BOOLEAN') {
		const word = value.toLowerCase();
		if (TRUE_WORDS.includes(word)) return { kind, value_bool: true };
		if (FALSE_WORDS.includes(word)) return { kind, value_bool: false };
		throw invalid('Use true or false.');
	}
	if (kind === 'DATE') {
		if (!/^\d{4}-\d{2}-\d{2}/.test(value)) throw invalid('Use a date such as 2026-12-31.');
		return { kind, value_date: value.slice(0, 10) };
	}
	if (kind === 'DATETIME') return { kind, value_datetime: value };

	// A choice can be given by its key or by the label shown in Ciarem.
	const optionKey = (choice: string) => {
		const match = (definition.options ?? []).find(
			(option) => option.key === choice || option.label.toLowerCase() === choice.toLowerCase(),
		);
		if (!match) {
			const labels = (definition.options ?? []).map((option) => option.label).join(', ');
			throw invalid(`Use one of: ${labels}.`);
		}
		return match.key;
	};
	if (SINGLE_SELECT_KINDS.includes(kind)) return { kind, value_json: optionKey(value) };
	if (kind === 'MULTI_SELECT') {
		const keys = value
			.split(',')
			.map((choice) => choice.trim())
			.filter(Boolean)
			.map(optionKey);
		return { kind, value_json: [...new Set(keys)] };
	}

	throw fail(`Custom Properties: ${label} can't be set from n8n`, 'Set it in Ciarem instead.');
}
