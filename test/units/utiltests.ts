// Copyright (c) Microsoft. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import assert = require('assert');
import * as util from '../../lib/Util';

describe('Util Tests', function () {

    before(() => {

    });

    after(() => {
    });

    describe('buildProxyBypassRegexFromEnv', () => {
        it('constructs RegExp for domain', () => {
            let regExp = util.buildProxyBypassRegexFromEnv('microsoft.com');
            assert(regExp, 'regExp should not be null');
        });

        it('constructs RegExp for wildcard domain', () => {
            let regExp = util.buildProxyBypassRegexFromEnv('*.microsoft.com');
            assert(regExp, 'regExp should not be null');
        });

        it('bypasses same domain', () => {
            let regExp = util.buildProxyBypassRegexFromEnv('microsoft.com');
            assert(regExp, 'regExp should not be null');
            let parsedUrl = new URL("https://microsoft.com/api/resource");
            let bypassed = regExp.test(parsedUrl.href);
            assert.equal(bypassed, true);
        });

        it('bypasses subdomain using wildcard', () => {
            let regExp = util.buildProxyBypassRegexFromEnv('*.microsoft.com');
            assert(regExp, 'regExp should not be null');
            let parsedUrl = new URL("https://subdomain.microsoft.com/api/resource");
            let bypassed = regExp.test(parsedUrl.href);
            assert.equal(bypassed, true);
        });       

    });

    describe('getUrl edge cases', () => {
        it('resolves absolute resource ignoring baseUrl', () => {
            let res: string = util.getUrl('http://other-server.com/path', 'http://base-server.com');
            assert.strictEqual(res, 'http://other-server.com/path', 'absolute resource should ignore baseUrl');
        });

        it('resolves relative resource appending to baseUrl with path', () => {
            let res: string = util.getUrl('sub/path', 'http://server.com/api/v1');
            assert.strictEqual(res, 'http://server.com/api/v1/sub/path', `should append to base path but got ${res}`);
        });

        it('resolves relative resource appending to baseUrl with trailing slash', () => {
            let res: string = util.getUrl('sub/path', 'http://server.com/api/v1/');
            assert.strictEqual(res, 'http://server.com/api/v1/sub/path', `should append to base path but got ${res}`);
        });

        it('resolves rooted resource replacing path of baseUrl', () => {
            let res: string = util.getUrl('/new/path', 'http://server.com/api/v1');
            assert.strictEqual(res, 'http://server.com/new/path', `rooted path should replace base path but got ${res}`);
        });

        it('preserves trailing slash on resource', () => {
            let res: string = util.getUrl('resources/', 'http://server.com/api');
            assert(res.endsWith('/'), `result should end with trailing slash: ${res}`);
        });

        it('preserves query parameters from resource', () => {
            let res: string = util.getUrl('/path?key=value', 'http://server.com');
            assert.strictEqual(res, 'http://server.com/path?key=value', `should preserve query params but got ${res}`);
        });

        it('handles baseUrl with port', () => {
            let res: string = util.getUrl('resource', 'http://server.com:8080/api');
            assert(res.indexOf(':8080') > -1, `should preserve port in result: ${res}`);
            assert(res.indexOf('resource') > -1, `should contain resource: ${res}`);
        });

        it('handles resource with fragment', () => {
            let res: string = util.getUrl('/path#section', 'http://server.com');
            assert.strictEqual(res, 'http://server.com/path#section', `should preserve fragment but got ${res}`);
        });

        it('appends relative resource when baseUrl has query parameters', () => {
            let res: string = util.getUrl('sub/path', 'http://server.com/api/v1?api-version=1');
            assert.strictEqual(res, 'http://server.com/api/v1/sub/path', `should append to base path without corrupting query handling but got ${res}`);
        });
    });

    describe('getUrl with query parameters', () => {
        it('appends to an existing query string', () => {
            let res: string = util.getUrl('items?x=1', 'https://h.com/api', { params: { a: 1 } });
            assert.strictEqual(res, 'https://h.com/api/items?x=1&a=1');
        });

        it('places the query before the fragment', () => {
            let res: string = util.getUrl('items#frag', 'https://h.com/api', { params: { a: 1 } });
            assert.strictEqual(res, 'https://h.com/api/items?a=1#frag');
        });

        it('encodes keys when shouldOnlyEncodeValues is false', () => {
            let res: string = util.getUrl('items', 'https://h.com/api', { params: { 'a b': 'c' }, options: { shouldOnlyEncodeValues: false } });
            assert.strictEqual(res, 'https://h.com/api/items?a%20b=c');
        });
    });

    describe('obtainContentCharset', () => {
        const charsetOf = (value: string) =>
            util.obtainContentCharset(<any>{ message: { headers: { 'content-type': `text/plain; charset=${value}` } } });

        it('matches charset names case-insensitively and by alias', () => {
            assert.strictEqual(charsetOf('UTF-16LE'), 'utf16le');
            assert.strictEqual(charsetOf('ISO-8859-1'), 'latin1');
            assert.strictEqual(charsetOf('"us-ascii"'), 'ascii');
            assert.strictEqual(charsetOf('shift_jis'), 'utf-8');
        });
    });
});