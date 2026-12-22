<?php

/**
 * @package Corex\Forms
 */

declare(strict_types=1);

namespace Corex\Forms\Schema;

defined('ABSPATH') || exit;

use Corex\Forms\Validation\RuleRegistry;
use InvalidArgumentException;

/**
 * Normalizes a code-defined form definition (fields → a canonical rule set). Field
 * names are normalized to a canonical key (the same key used for the input name and
 * the `corex_field_*` meta); two names that normalize to the same key, and any
 * unknown rule, are rejected — fail closed, surfaced to the developer (FR-005).
 */
final class SchemaResolver
{
    /** Field types whose answer is a number, so a bound on them compares the number. */
    private const NUMBER_TYPES = ['number', 'rating'];

    /** What `max` and `min` become on a field whose answer is not a number. */
    private const LENGTH_RULES = ['max' => 'max_length', 'min' => 'min_length'];

    public function __construct(private readonly RuleRegistry $rules)
    {
    }

    /**
     * @param array<string,array{type?:string,rules?:list<string>,label?:string}> $fields
     *
     * @return array<string,FieldSchema>
     *
     * @throws InvalidArgumentException on a duplicate field name or an unknown rule
     */
    public function resolve(array $fields): array
    {
        $schema = [];

        foreach ($fields as $key => $definition) {
            $name = $this->canonicalName((string) $key);

            if ($name === '') {
                throw new InvalidArgumentException(sprintf('Invalid form field name: "%s".', (string) $key));
            }

            if (isset($schema[$name])) {
                throw new InvalidArgumentException(sprintf('Duplicate form field name: "%s".', $name));
            }

            $type  = (string) ($definition['type'] ?? 'text');
            $rules = $this->boundsForField($type, $this->parseRules($definition['rules'] ?? []));

            $schema[$name] = new FieldSchema(
                $name,
                $type,
                (string) ($definition['label'] ?? (string) $key),
                $rules,
                $this->isRequired($rules),
                $this->parseOptions($definition['options'] ?? []),
                $this->labelMode((string) ($definition['label_mode'] ?? 'visible')),
                $this->width((string) ($definition['width'] ?? 'full')),
                (string) ($definition['class'] ?? ''),
                $this->parseAttrs($definition['attrs'] ?? []),
                (string) ($definition['placeholder'] ?? ''),
                (string) ($definition['help_text'] ?? ''),
                $definition['default_value'] ?? null,
                (string) ($definition['visibility'] ?? 'visible'),
                (string) ($definition['step_key'] ?? ''),
                (string) ($definition['personal_data_class'] ?? 'none'),
                (array) ($definition['extension_config'] ?? []),
            );
        }

        return $schema;
    }

    /**
     * Choice options as a value => label string map (used by select/radio/checkbox).
     * Accepts a map or a plain list (list items become their own value + label).
     *
     * @param array<int|string,mixed> $options
     *
     * @return array<string,string>
     */
    private function parseOptions(array $options): array
    {
        $parsed = [];

        foreach ($options as $value => $label) {
            if (is_int($value)) {
                $parsed[(string) $label] = (string) $label;

                continue;
            }

            $parsed[(string) $value] = (string) $label;
        }

        return $parsed;
    }

    private function labelMode(string $mode): string
    {
        return in_array($mode, ['visible', 'hidden', 'inline'], true) ? $mode : 'visible';
    }

    private function width(string $width): string
    {
        return in_array($width, ['full', 'half', 'third', 'two-thirds', 'quarter'], true) ? $width : 'full';
    }

    /**
     * Extra HTML attributes, restricted to a safe set so a definition can never override
     * the renderer-controlled structural/security attributes (name, id, type, class,
     * required, aria-*). Keys and values are coerced to strings.
     *
     * @param array<int|string,mixed> $attrs
     *
     * @return array<string,string>
     */
    private function parseAttrs(array $attrs): array
    {
        $reserved = ['name', 'id', 'type', 'class', 'required', 'value', 'aria-describedby'];
        $parsed = [];

        foreach ($attrs as $key => $value) {
            $attr = strtolower((string) $key);

            if (! is_string($key) || in_array($attr, $reserved, true) || str_starts_with($attr, 'on')) {
                continue;
            }

            $parsed[$attr] = (string) $value;
        }

        return $parsed;
    }

    /**
     * @param list<string> $specs
     *
     * @return list<array{rule:string,params:array<int,string>}>
     */
    private function parseRules(array $specs): array
    {
        $parsed = [];

        foreach ($specs as $spec) {
            $rule = $this->rules->parse((string) $spec);

            if (! $this->rules->has($rule['name'])) {
                throw new InvalidArgumentException(sprintf('Unknown validation rule: "%s".', $rule['name']));
            }

            $parsed[] = ['rule' => $rule['name'], 'params' => $this->canonicalParams($rule['name'], $rule['params'])];
        }

        return $parsed;
    }

    /**
     * `required_if` names another field, and answers are filed under canonical names: a rule that follows
     * `reach-by` reads `reach_by`, on the server and in the browser alike.
     *
     * @param array<int,string> $params
     *
     * @return array<int,string>
     */
    private function canonicalParams(string $rule, array $params): array
    {
        if ($rule === 'required_if' && isset($params[0])) {
            $params[0] = $this->canonicalName($params[0]);
        }

        return $params;
    }

    /**
     * Settles what `max:N` and `min:N` measure, from the field instead of from the answer.
     *
     * A field is a number when its type is one or it declares `numeric`; a bound there compares
     * the number. On every other field the bound becomes the matching length rule, so `2025` in a
     * message is four characters. Deciding it here hands the server and the browser one rule.
     *
     * @param list<array{rule:string,params:array<int,string>}> $rules
     *
     * @return list<array{rule:string,params:array<int,string>}>
     */
    private function boundsForField(string $type, array $rules): array
    {
        if (in_array($type, self::NUMBER_TYPES, true) || in_array('numeric', array_column($rules, 'rule'), true)) {
            return $rules;
        }

        return array_map(
            static fn (array $rule): array => ['rule' => self::LENGTH_RULES[$rule['rule']] ?? $rule['rule']] + $rule,
            $rules,
        );
    }

    /**
     * @param list<array{rule:string,params:array<int,string>}> $rules
     */
    private function isRequired(array $rules): bool
    {
        foreach ($rules as $rule) {
            if ($rule['rule'] === 'required') {
                return true;
            }
        }

        return false;
    }

    private function canonicalName(string $key): string
    {
        $normalized = preg_replace('/[^a-z0-9_]+/', '_', strtolower($key)) ?? '';

        return trim($normalized, '_');
    }
}
