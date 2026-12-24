import test from 'node:test';
import assert from 'node:assert/strict';
import {buildQuestionLink} from '../src/interactions/question-link.ts';
import {event} from '../src/config/event.ts';
test('question draft targets the configured organiser WhatsApp number',()=>{
  const link=new URL(buildQuestionLink(event.whatsapp,'How did you find your first customer?'));
  assert.equal(link.origin+link.pathname,event.whatsapp);
  assert(link.searchParams.get('text').includes('How did you find your first customer?'));
  assert(link.searchParams.get('text').includes('Meet Da Founder / live Q&A'));
});
test('WhatsApp draft preserves Hindi, special characters, emoji and newlines',()=>{
  const question='पहला idea कैसे test किया? & # ₹ + 🚀\nSecond line';
  const url=new URL(buildQuestionLink(event.whatsapp,'  '+question+'  '));
  assert(url.searchParams.get('text').includes(question));
});
test('blank or overlong questions never generate a message',()=>{
  assert.equal(buildQuestionLink(event.whatsapp,' \n\t '),null);
  assert.equal(buildQuestionLink(event.whatsapp,'a'.repeat(1001)),null);
  assert(buildQuestionLink(event.whatsapp,'a'.repeat(1000)));
});
