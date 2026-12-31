//! Local-only search kernel. UTF-16 preserves JavaScript String.includes semantics,
//! including unpaired surrogates. All buffers are bounded and owned by Rust.
use std::cell::RefCell;

const MAX_UNITS: usize = 4_000_000;
const MAX_ROWS: usize = 10_000;
const MAX_QUERY: usize = 600;

#[derive(Default)]
struct Search {
    text: Vec<u16>,
    ends: Vec<u32>,
    query: Vec<u16>,
    matches: Vec<u32>,
}
thread_local! { static INDEX: RefCell<Search> = RefCell::new(Search::default()); }

#[no_mangle]
pub extern "C" fn prepare(units: usize, rows: usize) -> u32 {
    if units > MAX_UNITS || rows > MAX_ROWS { return 0; }
    INDEX.with(|s| {
        let mut s = s.borrow_mut();
        s.text.resize(units, 0);
        s.ends.resize(rows, 0);
        s.query.resize(MAX_QUERY, 0);
        s.matches.resize(rows, 0);
    });
    1
}
#[no_mangle]
pub extern "C" fn text_ptr() -> *mut u16 { INDEX.with(|s| s.borrow_mut().text.as_mut_ptr()) }
#[no_mangle]
pub extern "C" fn ends_ptr() -> *mut u32 { INDEX.with(|s| s.borrow_mut().ends.as_mut_ptr()) }
#[no_mangle]
pub extern "C" fn query_ptr() -> *mut u16 { INDEX.with(|s| s.borrow_mut().query.as_mut_ptr()) }
#[no_mangle]
pub extern "C" fn matches_ptr() -> *const u32 { INDEX.with(|s| s.borrow().matches.as_ptr()) }

// Invalid lengths/offsets fail closed with a sentinel (never used as a row count).
#[no_mangle]
pub extern "C" fn search(query_len: usize) -> u32 {
    if query_len > MAX_QUERY { return u32::MAX; }
    INDEX.with(|cell| {
        let mut s = cell.borrow_mut();
        let Search { text, ends, query, matches } = &mut *s;
        let Some(q) = query.get(..query_len) else { return u32::MAX };
        let mut start = 0;
        let mut n = 0;
        for (i, end) in ends.iter().enumerate() {
            let end = *end as usize;
            let Some(row) = text.get(start..end) else { return u32::MAX };
            if contains(row, q) { matches[n] = i as u32; n += 1; }
            start = end;
        }
        if start != text.len() { return u32::MAX; }
        n as u32
    })
}
fn contains(text: &[u16], query: &[u16]) -> bool {
    if query.is_empty() { return true; }
    if query.len() > text.len() { return false; }
    if query.len() == 1 { return text.contains(&query[0]); }
    let first = query[0];
    text[..=text.len()-query.len()].iter().enumerate().any(|(i, &ch)|
        ch == first && text[i+1..i+query.len()] == query[1..])
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn exact_search() {
        assert!(contains(&[1,2,3,2,3], &[2,3]));
        assert!(contains(&[], &[]));
        assert!(!contains(&[1], &[1,2]));
        assert!(contains(&[0xd800,0xdc00], &[0xd800]));
        assert!(!contains(&[1,2,3], &[3,4]));
    }
    #[test] fn limits() {
        assert_eq!(prepare(MAX_UNITS+1, 0), 0);
        assert_eq!(prepare(0, MAX_ROWS+1), 0);
        assert_eq!(search(MAX_QUERY+1), u32::MAX);
    }
    #[test] fn ordered_duplicates_and_invalid_offsets() {
        assert_eq!(prepare(6, 3), 1);
        INDEX.with(|s| { let mut s=s.borrow_mut(); s.text.copy_from_slice(&[1,2,3,4,1,2]); s.ends.copy_from_slice(&[2,4,6]); s.query[0]=1; });
        assert_eq!(search(1), 2);
        INDEX.with(|s| { assert_eq!(&s.borrow().matches[..2], &[0,2]); s.borrow_mut().ends[2]=7; });
        assert_eq!(search(1), u32::MAX);
    }
}
